import { mkdirSync, readdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NO_CHOICE } from '../../shared/workers/worker-choice';
import type { Project, WorktreeEntry } from '../../shared/app/bridge';
import type { LogDraft } from '../../shared/app/log-entry';
import { addCard, columnNamed, emptyBoard } from '../../shared/board/board';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import type { PaneReading } from '../../shared/panes/pane-reading';
import { terminalId } from '../../shared/panes/terminals';
import { screenKey } from '../../shared/workers/screen-key';
import type { BoundAction } from '../actions/action';
import { testState } from '../testing/kept-state';
import { temporaryFolder } from '../testing/temporary-folder';
import { leaveHook } from './hooks-left';
import type { PoolPorts } from './pane-pool-ports';
import { sessionRequestPorts, type SessionRequestMain } from './session-request-ports';

const crm: Project = { name: 'crm', path: '/work/crm', missing: false };
const entry: WorktreeEntry = {
  cardId: 'a', title: 'Fix login', projectPath: '/work/crm', branch: 'fix-login', worktreePath: '/work/crm.worktrees/fix-login',
  pane: 2, startedAt: '2026-11-27T12:00:00.000Z', reviewing: true,
};

// A recording action: every call's input, answered with an empty output.
function action(calls: Record<string, unknown>[]): BoundAction<{ output: string; index: number; handed: boolean }> {
  return { name: 'fake', words: [], call: async (raw) => { calls.push(raw); return { output: '', index: 1, handed: false }; } };
}

function fakeMain(board: PoolPorts['board'] = () => null) {
  const dispatched: Record<string, unknown>[] = [];
  const taken: unknown[][] = [];
  const given: unknown[][] = [];
  const forgotten: string[] = [];
  const sent: unknown[][] = [];
  const logged: LogDraft[] = [];
  const recorded: WorktreeEntry[] = [];
  const readings: PaneReading[] = [
    { index: 1, foreground: 'zsh', shell: 'zsh', command: { args: [], directory: '/work/crm' }, inWorktree: false, screen: false },
    { index: 2, foreground: 'zsh', shell: 'zsh', command: { args: ['claude'], directory: entry.worktreePath }, inWorktree: true, screen: false },
    { index: 3, foreground: 'npm', shell: 'zsh', command: { args: [], directory: '/work/crm' }, inWorktree: false, screen: false },
  ];
  const main: SessionRequestMain = {
    projects: [crm, undefined],
    agents: { has: () => false, askerOf: () => undefined }, workerAgent: () => null,
    readings: {
      slotOfProject: () => 0, openPanes: () => [1, 2, 3], agentIn: () => false, inTurn: () => false,
      agentAtWorkIn: (worktree) => (worktree === entry.worktreePath ? terminalId(0, 2) : undefined),
      directoryOf: (id) => (id === terminalId(0, 2) ? entry.worktreePath : '/work/crm'), paneReadingsIn: () => readings,
    },
    mainsWorkers: new Map([[terminalId(0, 2), '/work/crm']]),
    openProject: async () => 0,
    pane: { open: action([]), dispatch: action(dispatched), close: action([]), send: action([]), model: action([]), modelOf: () => null, nameOf: () => undefined },
    worktrees: { entries: () => [entry, ...recorded], record: (made) => { recorded.push(made); return made; }, takePane: (...args) => { taken.push(args); return []; } },
    reviews: { forget: (cardId) => { forgotten.push(cardId); }, starting: () => [] },
    giveCardPane: (...args) => { given.push(args); return args[0]; },
    sendToRenderer: (...args) => { sent.push(args); },
    prompt: () => null,
    browser: { turnEnded: () => undefined },
    mail: { tell: () => 'm1', tellProject: () => undefined, draftTo: () => 'd1', sendDraftTo: () => 'd1', reported: () => undefined, personTyped: () => undefined },
    chats: { withdraw: async () => { throw new Error('already sent'); } },
    worktree: { makeThrowaway: async () => ({ output: '', worktreePath: '/tmp/w', branch: 'w', toSetUp: 'pnpm install' }), throwawayPorts: {} as SessionRequestMain['worktree']['throwawayPorts'] },
    hasKeyboard: () => false,
    screenIn: () => false,
    log: (draft) => { logged.push(draft); },
    boardLog: { latest: () => null },
    pool: { board } as Pick<PoolPorts, 'board'> as PoolPorts,
    reviewQueued: () => false,
    stallMinutes: () => 20,
    interrupt: () => undefined,
    jobsWaiting: () => [],
    stopsKept: testState().value('worker-stops'),
    userData: temporaryFolder('user-data-'),
    reported: () => undefined,
  };
  return { main, dispatched, taken, given, forgotten, sent, logged, recorded };
}

const start = { directory: '/work/crm', prompt: 'go', as: null, choice: NO_CHOICE, dispatcherPath: '/work/crm' };

describe('sessionRequestPorts', () => {
  it('keeps a worker\'s stop under its project and number, and none of a project that has closed', () => {
    const { main } = fakeMain();
    const { stops } = sessionRequestPorts(main);
    for (const id of [terminalId(0, 2), terminalId(1, 2)]) stops.set(id, { state: 'done', since: 1, byUser: false });
    expect(main.stopsKept.read()).toEqual([{ projectPath: '/work/crm', index: 2, state: 'done', since: 1, byUser: false }]);
  });

  it('reads the hooks a project\'s terminals left while no app ran', () => {
    const { main } = fakeMain();
    leaveHook(main.userData, ['notify', '4:2', 'done'], '/work/crm');
    expect([...sessionRequestPorts(main).hooksLeft('/work/crm')]).toMatchObject([[2, { args: ['notify', '4:2', 'done'] }]]);
  });

  it('drops what a pane\'s terminal left once a later hook of it is heard', () => {
    const { main } = fakeMain();
    leaveHook(main.userData, ['notify', '4:2', 'done'], '/work/crm');
    const ports = sessionRequestPorts(main);
    for (const id of [terminalId(0, 3), terminalId(1, 2), terminalId(0, 2)]) {
      expect(readdirSync(join(main.userData, 'hooks-left'))).toHaveLength(1);
      ports.hookHeard(id);
    }
    expect(ports.hooksLeft('/work/crm').size).toBe(0);
  });

  // The app's own review runs outside, so it has to know whoever wrote in the worktree.
  it('marks the worktree an agent in the sandbox is put in, by its card or its folder', async () => {
    const { main, given, recorded, forgotten } = fakeMain();
    const ports = sessionRequestPorts(main);
    await ports.startWorker(terminalId(0, 4), { ...start, as: 'agent', cardId: 'a' });
    expect(given).toEqual([[{ ...entry, reviewing: false, sandboxed: true }, 4]]);
    await ports.startWorker(terminalId(0, 4), { ...start, as: 'agent', cardId: null, directory: `${entry.worktreePath}/packages/web` });
    expect(recorded).toEqual([{ ...entry, sandboxed: true }]);
    // A yes to the review of the branch before is over, by either way in.
    expect(forgotten).toEqual(['a', 'a']);
    await ports.startWorker(terminalId(0, 4), { ...start, cardId: null, directory: entry.worktreePath });
    expect(recorded).toHaveLength(1);
  });

  // Its yes was to the branch without this agent's work, and the worktree has no record while its packages go in.
  it('puts no agent in the sandbox where a review is about to start, queued or starting', async () => {
    const { main, dispatched, given, recorded } = fakeMain(() => addCard(emptyBoard(), { column: 1, card: 0 }, 'a', 'Fix login').board);
    const queued = sessionRequestPorts({ ...main, reviewQueued: (cardId) => cardId === 'a' });
    const starting = sessionRequestPorts({
      ...main, reviews: { ...main.reviews, starting: () => [{ cardId: 'a', worktreePath: entry.worktreePath }] }, worktrees: { ...main.worktrees, entries: () => [] },
    });
    const refused = { refused: expect.stringContaining('a review of card a is about to start') as string };
    for (const ports of [queued, starting]) {
      expect(await ports.startWorker(terminalId(0, 4), { ...start, as: 'agent', cardId: null, directory: entry.worktreePath })).toEqual(refused);
      expect(await ports.startWorker(terminalId(0, 4), { ...start, as: 'agent', cardId: 'a', directory: entry.worktreePath })).toEqual(refused);
      expect(await ports.makeCardWorktree('/work/crm', 'a')).toEqual(refused);
    }
    expect([dispatched, given, recorded]).toEqual([[], [], []]);
    await queued.startWorker(terminalId(0, 4), { ...start, as: 'agent', cardId: null, directory: '/work/crm.worktrees/other' });
    expect(dispatched).toHaveLength(1);
  });

  it('marks it also when the folder is a link to it', async () => {
    const folder = temporaryFolder('card-worktree-');
    const [worktreePath, link] = [join(folder, 'worktree'), join(folder, 'link')];
    mkdirSync(worktreePath);
    symlinkSync(worktreePath, link);
    const { main, recorded, dispatched } = fakeMain();
    const linked = { ...main, worktrees: { ...main.worktrees, entries: () => [{ ...entry, worktreePath }] } };
    await sessionRequestPorts(linked).startWorker(terminalId(0, 4), { ...start, as: 'agent', cardId: null, directory: link });
    expect(recorded).toEqual([{ ...entry, worktreePath, sandboxed: true }]);
    expect(dispatched).toMatchObject([{ directory: worktreePath }]);
  });

  it("gives a card's worker the card's record, its review over, and dispatches it in the project, named for the card", async () => {
    const { main, dispatched, given, forgotten, taken } = fakeMain();
    await sessionRequestPorts(main).startWorker(terminalId(0, 4), { ...start, cardId: 'a' });
    expect(forgotten).toEqual(['a']);
    expect(given).toEqual([[{ ...entry, reviewing: false }, 4]]);
    expect(taken).toEqual([]);
    expect(dispatched).toEqual([{ id: terminalId(0, 4), projectPath: '/work/crm', directory: '/work/crm', prompt: 'go', resume: null, cardId: 'a', dispatcherPath: '/work/crm', as: null, choice: NO_CHOICE, name: 'Fix login' }]);
  });

  it('takes the pane off any card for a worker with none, falling back to its folder on a closed page', async () => {
    const { main, dispatched, given, taken } = fakeMain();
    await sessionRequestPorts(main).startWorker(terminalId(1, 4), { ...start, directory: '/work/gone', cardId: null });
    expect(given).toEqual([]);
    expect(taken).toEqual([['', 4, '']]);
    expect(dispatched[0]).toMatchObject({ projectPath: '/work/gone', directory: '/work/gone' });
  });

  it("answers a card's worktree only for its own project", () => {
    const ports = sessionRequestPorts(fakeMain().main);
    expect(ports.cardWorktree('/work/crm', 'a')).toBe(entry.worktreePath);
    expect(ports.cardWorktree('/work/api', 'a')).toBeUndefined();
    expect(ports.cardWorktree('/work/crm', 'b')).toBeUndefined();
  });

  it('makes a worktree for a card that has none, once, and keeps it as the card\'s', async () => {
    const { board } = addCard(emptyBoard(), { column: 1, card: 0 }, 'b', 'Fix logout');
    const { main, recorded } = fakeMain(() => board);
    const ports = sessionRequestPorts(main);
    expect(await Promise.all([ports.makeCardWorktree('/work/crm', 'b'), ports.makeCardWorktree('/work/crm', 'b'), ports.makeCardWorktree('/work/crm', 'c')])).toEqual([
      expect.objectContaining({ worktreePath: '/tmp/w' }), { refused: 'card b is getting its worktree now' }, { refused: 'card c is not on the board' },
    ]);
    expect(recorded).toMatchObject([{ cardId: 'b', title: 'Fix logout', projectPath: '/work/crm', branch: 'w', worktreePath: '/tmp/w', pane: null, reviewing: false, sandboxed: true, toSetUp: 'pnpm install' }]);
    expect([ports.setUpLeft('/tmp/w'), ports.setUpLeft(entry.worktreePath)]).toEqual(['pnpm install', undefined]);
    expect(ports.cardWorktree('/work/crm', 'b')).toBe('/tmp/w');
  });

  it('names what keeps a pane busy, and nothing for an idle or unknown one', () => {
    const ports = sessionRequestPorts(fakeMain().main);
    expect([1, 2, 3, 9].map((index) => ports.busyWith(terminalId(0, index)))).toEqual([null, 'an agent', 'npm', null]);
  });

  it("lists the manager and every open page, and reads a pane's folder and dispatcher", () => {
    const ports = sessionRequestPorts(fakeMain().main);
    expect(ports.openSlots()).toEqual([{ slot: MANAGER_SLOT, name: expect.any(String) }, { slot: 0, name: 'crm' }]);
    expect(ports.projectPath(1)).toBeUndefined();
    expect(ports.directoryOf(terminalId(0, 2))).toBe(entry.worktreePath);
    expect(ports.directoryOf(terminalId(0, 3))).toBe('/work/crm');
    expect(ports.dispatcherOf(terminalId(0, 2))).toBe('/work/crm');
  });

  it("logs and shows a released pane, logs a thrown-away one, and swallows a withdrawal that came too late", () => {
    const { main, sent, logged } = fakeMain();
    const ports = sessionRequestPorts(main);
    ports.released(terminalId(0, 2), 'card done', 'closed');
    ports.threwAway(terminalId(0, 3), 'nothing in it', '/work/crm');
    ports.mark(terminalId(0, 2), 'done');
    expect(() => ports.withdraw(0, 'm1')).not.toThrow();
    expect(logged).toEqual([
      { level: 'info', kind: 'pane', project: '/work/crm', message: 'closed: card done' },
      { level: 'info', kind: 'worktree', project: '/work/crm', message: `pane ${terminalId(0, 3)} closed: nothing in it` },
    ]);
    expect(sent).toEqual([['pane:released', `Closed pane ${terminalId(0, 2)}: card done`], ['pane:mark', terminalId(0, 2), 'done']]);
  });

  it('hands open, close and send to the pane actions, and finds the page a folder is in', async () => {
    const { main } = fakeMain();
    const opened: Record<string, unknown>[] = [];
    const closed: Record<string, unknown>[] = [];
    const typed: Record<string, unknown>[] = [];
    const ports = sessionRequestPorts({ ...main, pane: { ...main.pane, open: action(opened), close: action(closed), send: action(typed) } });
    await ports.open(0);
    await ports.close(terminalId(0, 2));
    await ports.send(terminalId(0, 2), 'go on', '/work/crm', null);
    expect([opened, closed, typed]).toEqual([[{ slot: 0 }], [{ id: terminalId(0, 2) }], [{ id: terminalId(0, 2), text: 'go on', dispatcherPath: '/work/crm', from: null }]]);
    expect(ports.slotOf('/work/crm/src')).toBe(0);
    expect(ports.slotOf('/work/api')).toBe(-1);
  });

  it('tells the pool of a prompt the person typed into a pane, but not of a screen, whose box says so itself', () => {
    const { main } = fakeMain();
    const typed: string[] = [];
    const ports = sessionRequestPorts({ ...main, screenIn: (pane) => pane === terminalId(0, 1), pool: { ...main.pool, personTyped: (pane) => { typed.push(pane); } } });
    ports.personTyped(terminalId(0, 1));
    ports.personTyped(terminalId(0, 2));
    expect(typed).toEqual([terminalId(0, 2)]);
  });

  it("reads the card a pane's record names off the board", () => {
    const ports = sessionRequestPorts(fakeMain().main);
    expect(ports.finishedCard(terminalId(0, 2))).toBeNull();
    expect(ports.paneCard(terminalId(0, 2))).toEqual({ id: 'a', title: 'Fix login', column: null, branch: 'fix-login' });
    expect(ports.paneCard(terminalId(0, 1))).toBeUndefined();
  });

  // A worker's `board move` to Done, then its `pane finish`, was told its card was not Done: finish read
  // the move log's copy, which hears of a move written plainly only later.
  it("reads a pane's finished card for pane finish off the board the pool reads off the disk", () => {
    const done = addCard(emptyBoard(), { column: columnNamed(emptyBoard(), 'Done'), card: 0 }, 'a', 'Fix login').board;
    const ports = sessionRequestPorts(fakeMain(() => done).main);
    expect(ports.finishedCard(terminalId(0, 2))).toBeNull();
    expect(ports.finishedCard(terminalId(0, 2), { fresh: true })).toBe('Done');
  });

  it('finds the agent that hears of a worker while it sits in its pane, and the page\'s main after', () => {
    const { main } = fakeMain();
    const inPanes = new Set([terminalId(0, 1), terminalId(MANAGER_SLOT, 2)]);
    const ports = sessionRequestPorts({ ...main, agents: { has: (id) => inPanes.has(id), askerOf: (id) => (id === terminalId(0, 2) ? { session: 's1', place: 1 } : undefined) } });
    expect(ports.agentHearing(terminalId(0, 2))).toBe(screenKey(terminalId(0, 1)));
    expect(ports.agentHearing(terminalId(0, 3))).toBeUndefined();
    expect(ports.agentAt('/work/crm', { session: 's1', place: 5 })).toBeUndefined();
    // A page's main hears under its slot.
    inPanes.add(terminalId(0, 0));
    expect(ports.agentAt('/work/crm', { session: 's1', place: 0 })).toBe(0);
    inPanes.clear();
    expect(ports.agentHearing(terminalId(0, 2))).toBeUndefined();
  });
});
