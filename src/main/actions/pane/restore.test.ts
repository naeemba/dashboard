import { describe, expect, it } from 'vitest';
import type { WorktreeEntry } from '../../../shared/app/bridge';
import type { PaneCommand } from '../../../shared/panes/pane-reading';
import { EDITOR_INDEX, workersOfSlot } from '../../../shared/panes/terminals';
import { paneKey, type Survivor } from '../../panes/pane-host-protocol';
import type { PaneShell } from '../../panes/pane-shell';
import type { PaneConversation } from '../../workers/claude-resume';
import { bind } from '../action';
import type { PaneDispatchInput } from './dispatch';
import { paneRestore, type PaneRestorePorts, type ScreenBack } from './restore';

const API = '/work/api';
const OURS = '11111111-1111-1111-1111-111111111111';
const MAINS = '22222222-2222-2222-2222-222222222222';
const CARDS = '33333333-3333-3333-3333-333333333333';
const CARD: WorktreeEntry = {
  cardId: 'card-1', title: 'fix', projectPath: API, branch: 'fix', worktreePath: '/work/api.worktrees/fix',
  pane: null, startedAt: '', reviewing: false,
};

function survivor(index: number): Survivor {
  return { key: paneKey(API, index), pid: 1, file: 'zsh', args: ['claude'], cwd: API, cols: 80, rows: 24, foreground: 'claude', screen: '' };
}

function restoring(saved: Map<number, PaneConversation>, kept: Survivor[] = [], screens: ScreenBack[] = [], failing: string | null = null, ended: Survivor[] = []) {
  const commands = new Map<string, PaneCommand>();
  const dispatched: PaneDispatchInput[] = [];
  const records: WorktreeEntry[] = [];
  const mainsWorkers = new Map<string, string>();
  const listened: string[] = [];
  const names = new Map<string, string>();
  const spawned: string[] = [];
  const cameBack: unknown[][] = [];
  const ports: PaneRestorePorts = {
    // With the mains the panes report to at that moment: what a worker does is told to its main.
    cameBack: (...said) => { cameBack.push([...said, [...mainsWorkers.keys()]]); },
    kept: () => kept.map((each) => ({ survivor: each, shell: {} as PaneShell })),
    ended: () => ended,
    listenTo: (id) => { listened.push(id); },
    takeResume: (_projectPath, index) => saved.get(index) ?? null,
    owedResumes: () => [...saved.keys()].filter((index) => index > 0 && !kept.some((each) => each.key === paneKey(API, index))),
    moveResume: () => undefined,
    screensBack: () => screens,
    worktrees: () => [CARD],
    panesBeforeLaunch: new Map([['card-1', 2]]),
    realPath: (folder) => folder,
    givePane: (entry, index) => { records.push({ ...entry, pane: index }); },
    name: (id, name) => { names.set(id, name); },
    mainsWorkers,
    hasCommand: (id) => commands.has(id),
    setPaneCommand: (id, command) => { commands.set(id, command); },
    reserve: (id, directory) => { commands.set(id, { args: [], directory }); },
    spawn: (id) => { spawned.push(id); },
    openPanes: (slot) => workersOfSlot(commands.keys(), slot),
    dispatch: async (input) => {
      dispatched.push(input);
      if (input.id === failing) throw new Error(`${input.id} would not start`);
      return { output: 'started' };
    },
  };
  return { restore: bind(paneRestore, ports), commands, dispatched, records, mainsWorkers, listened, names, spawned, cameBack };
}

describe('pane.restore', () => {
  it('carries every saved conversation on through pane.dispatch: yours, main\'s worker and a card\'s agent', async () => {
    const { restore, dispatched, records } = restoring(new Map([
      [1, { session: OURS, directory: API }],
      [2, { session: CARDS, directory: CARD.worktreePath }],
      [3, { session: MAINS, directory: API, dispatched: true, dispatcher: '/work/desk', name: 'fix the timeout' }],
    ]));
    await restore.call({ slot: 2, projectPath: API, firstPane: null });
    expect(dispatched).toMatchObject([
      { id: '2:1', directory: API, resume: OURS, prompt: null, dispatcherPath: null, as: 'terminal', name: null },
      { id: '2:2', directory: CARD.worktreePath, resume: CARDS, dispatcherPath: null, as: 'terminal', name: 'fix' },
      { id: '2:3', directory: API, resume: MAINS, dispatcherPath: '/work/desk', as: 'terminal', name: 'fix the timeout' },
    ]);
    expect(records).toEqual([{ ...CARD, pane: 2 }]);
  });

  it('starts again the plain shells the launch\'s replace ended, leaving agents to their resumes and the editor to the screen', async () => {
    const shell = (index: number): Survivor => ({ ...survivor(index), args: ['-l'], cwd: `${API}/sub` });
    const { restore, commands, dispatched, spawned } = restoring(new Map([[2, { session: OURS, directory: API }]]), [], [], null, [
      shell(1), shell(2), survivor(3), shell(EDITOR_INDEX),
    ]);
    await restore.call({ slot: 2, projectPath: API, firstPane: null });
    expect(spawned).toEqual(['2:1']);
    expect(commands.get('2:1')).toEqual({ args: [], directory: `${API}/sub` });
    expect(dispatched.map(({ id }) => id)).toEqual(['2:2']);
  });

  it('opens the first pane that was not main\'s in a worker after the rest', async () => {
    const { restore, dispatched } = restoring(new Map([[1, { session: OURS, directory: API }]]));
    await restore.call({ slot: 2, projectPath: API, firstPane: { session: MAINS, directory: '/elsewhere' } });
    expect(dispatched.map((each) => [each.id, each.resume])).toEqual([['2:1', OURS], ['2:2', MAINS]]);
  });

  it('adopts the shells the host kept, the editor\'s as the editor, before the resumes', async () => {
    const { restore, commands, dispatched, listened } = restoring(new Map(), [survivor(1), survivor(-1)]);
    await restore.call({ slot: 2, projectPath: API, firstPane: null });
    expect(commands.get('2:1')).toEqual({ args: ['claude'], directory: API });
    expect(commands.get('2:-1')).toEqual({ args: 'editor', directory: API });
    expect(listened).toEqual(['2:1', '2:-1']);
    expect(dispatched).toEqual([]);
  });

  it('says what is known of each Claude\'s turn once every pane is back, before anything is awaited', () => {
    const screen = { index: 4, directory: API, session: CARDS, dispatcherPath: '/work/desk' };
    const { restore, cameBack } = restoring(
      new Map([[1, { session: OURS, directory: API, dispatched: true }], [2, { session: MAINS, directory: API }]]),
      [survivor(1)], [{ ...screen, turn: 'over' }, { ...screen, index: 5 }],
    );
    void restore.call({ slot: 2, projectPath: API, firstPane: null });
    expect(cameBack).toEqual([[2, API, [{ index: 1, turn: 'unheard' }, { index: 2, turn: 'lost' }, { index: 4, turn: 'over' }], ['2:1', '2:4', '2:5']]]);
  });

  it('names a card\'s pane for its card when the host kept it or its screen comes back, with no dispatch to name it', async () => {
    const card = { session: CARDS, directory: CARD.worktreePath };
    const kept = restoring(new Map([[2, card]]), [survivor(2)]);
    await kept.restore.call({ slot: 2, projectPath: API, firstPane: null });
    expect(kept.dispatched).toEqual([]);
    expect([...kept.names]).toEqual([['2:2', 'fix']]);
    const screen = restoring(new Map(), [], [{ index: 2, dispatcherPath: '/work/desk', ...card }]);
    await screen.restore.call({ slot: 2, projectPath: API, firstPane: null });
    expect([...screen.names]).toEqual([['2:2', 'fix']]);
  });

  it('names a worker screen with no card by the name it started with, and leaves one that had none unnamed', async () => {
    const { restore, names } = restoring(new Map(), [], [
      { index: 3, directory: API, session: OURS, dispatcherPath: '/work/desk', taskName: 'fix the ratehawk timeout' },
      { index: 4, directory: API, session: MAINS, dispatcherPath: null, taskName: null },
    ]);
    await restore.call({ slot: 2, projectPath: API, firstPane: null });
    expect([...names]).toEqual([['2:3', 'fix the ratehawk timeout']]);
  });

  it('opens a worker screen\'s pane again when it closed, and gives main its worker back', async () => {
    const { restore, commands, mainsWorkers } = restoring(new Map(), [], [
      { index: 4, directory: API, session: MAINS, dispatcherPath: '/work/desk' },
    ]);
    await restore.call({ slot: 2, projectPath: API, firstPane: null });
    expect(commands.get('2:4')).toEqual({ args: [], directory: API });
    expect(mainsWorkers.get('2:4')).toBe('/work/desk');
  });

  it('brings back the panes after a resume that fails, then fails with it', async () => {
    const { restore, dispatched, commands } = restoring(new Map([
      [1, { session: OURS, directory: API }],
      [2, { session: MAINS, directory: API }],
    ]), [], [{ index: 4, directory: API, session: CARDS, dispatcherPath: null }], '2:1');
    await expect(restore.call({ slot: 2, projectPath: API, firstPane: null })).rejects.toThrow('2:1 would not start');
    expect(dispatched.map((each) => each.id)).toEqual(['2:1', '2:2']);
    expect(commands.get('2:4')).toEqual({ args: [], directory: API });
  });

  it('has every pane set by the time the call returns, before anything is awaited', () => {
    const { restore, dispatched } = restoring(new Map([[1, { session: OURS, directory: API }]]));
    void restore.call({ slot: 2, projectPath: API, firstPane: null });
    expect(dispatched).toHaveLength(1);
  });
});
