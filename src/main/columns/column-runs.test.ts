import { describe, expect, it } from 'vitest';
import type { WorktreeEntry } from '../../shared/app/bridge';
import { addComment, columnNamed, moveCardById, newColumn, selectionOf, type Board, type Card } from '../../shared/board/board';
import { terminalId } from '../../shared/panes/terminals';
import { NO_CHOICE } from '../../shared/workers/worker-choice';
import { keptInMemory } from '../testing/kept-state';
import type { QueuedStart } from '../actions/pane/queue';
import { STOP_SETTLE_MS, type QueueEntry } from '../workers/pane-pool';
import type { WorkerStop } from '../workers/worker-stops';
import { columnRuns, FILES_ASKED_MS, type ColumnRunPorts } from './column-runs';
import { ASKED_MS } from './run-steps';
import { seenInstructions } from './seen-instructions';

const PROJECT = '/work/api';
const WORK = { title: 'Fix login', column: 'QA' };
const PANE = terminalId(0, 1);
const card: Card = { id: 'card', title: 'Fix login', notes: 'It logs you out', priority: 'medium', parent: null };
const made: WorktreeEntry = { cardId: 'card', title: 'Fix login', projectPath: PROJECT, branch: 'fix-login', worktreePath: '/work/api.worktrees/fix-login', pane: 1, startedAt: '', reviewing: false };
const queued: QueueEntry = { id: 'q1', dispatcherPath: PROJECT, projectPath: PROJECT, cardId: 'card', after: null, returnTo: { from: 'Doing', into: 'QA' }, queuedAt: '', work: { kind: 'column', ...WORK } };

const boardInQa = (): Board => ({ columns: [
  newColumn('Doing', []),
  newColumn('QA', [card], { type: 'in progress', instruction: '/qa the card', pass: 'Review', fail: 'Doing' }),
  newColumn('Review', []),
] });

// The instruction of QA read by the person already.
function readAlready() {
  const kept = keptInMemory();
  seenInstructions(kept).add(PROJECT, '/qa the card');
  return kept;
}

// One open project with the card in QA. A start puts an agent in pane 1.
function project(over: Partial<ColumnRunPorts> = {}, worktrees: WorktreeEntry[] = [], kept = keptInMemory()) {
  const state = { board: boardInQa(), worktrees, now: 1_000_000, stop: undefined as WorkerStop | undefined, files: [] as string[] };
  const seen = { made: 0, prompts: [] as string[], asked: [] as string[], released: [] as string[], told: [] as string[], marked: 0 };
  const waiting: QueuedStart[] = [];
  const agents = new Set<string>();
  const putAgent = () => {
    state.worktrees = state.worktrees.map((entry) => ({ ...entry, pane: 1 }));
    state.stop = undefined;
    agents.add(PANE);
  };
  const runs = columnRuns({
    kept,
    keptSeen: readAlready(),
    keptCounts: keptInMemory(),
    board: () => state.board,
    worktrees: () => state.worktrees,
    recordWorktree: (entry) => { state.worktrees = [entry]; return entry; },
    dropDeadWorktrees: () => undefined,
    makeWorktree: async () => { seen.made += 1; return { output: '', branch: made.branch, worktreePath: made.worktreePath }; },
    uncommitted: async () => state.files,
    baseBranch: async () => ({ remote: 'origin', branch: 'main' }),
    recipe: () => '',
    slotOf: () => 0,
    agentIn: (pane) => agents.has(pane),
    agentWorksIn: () => false,
    pausedOn: () => null,
    worktreeHeld: () => undefined,
    stopOf: () => state.stop,
    ask: (_pane, text) => { seen.asked.push(text); },
    release: async (pane) => { agents.delete(pane); seen.released.push(pane); return { output: '' }; },
    workerAgent: () => null,
    sandboxRefusal: async () => null,
    startAgentOnCard: async (_projectPath, _cardId, prompt) => { seen.prompts.push(prompt); putAgent(); return { output: '' }; },
    attachPane: async (_entry, _slot, prompt) => { seen.prompts.push(prompt); putAgent(); return { ok: true, entry: made, pane: PANE }; },
    queue: (_projectPath, run) => run(),
    forgetReview: () => undefined,
    drain: () => undefined,
    waiting: () => waiting,
    tellMain: (_projectPath, text) => { seen.told.push(text); },
    marked: () => { seen.marked += 1; },
    now: () => state.now,
    ...over,
  });
  const settled = () => new Promise((resolve) => { setImmediate(resolve); });
  return {
    runs, state, seen, agents, kept, settled, waiting,
    begin: () => runs.begin(PROJECT, 'card', WORK),
    // The agent's turn ends, and the pool drains once that has settled.
    async stops() {
      state.stop = { state: 'done', since: state.now + 1, byUser: false };
      state.now += 1 + STOP_SETTLE_MS;
      runs.look();
      await settled();
    },
    marks: () => runs.shown(PROJECT, state.board).runs,
    underWay: () => runs.shown(PROJECT, state.board).underWay.card,
  };
}

describe('starting a run', () => {
  it('makes the worktree the card has none of, and starts the agent on the instruction and the card with its comments', async () => {
    const { begin, state, seen, runs } = project();
    state.board = addComment(state.board, selectionOf(state.board, 'card')!, 'QA failed: the button is dead').board;
    await expect(begin()).resolves.toEqual({ output: `QA runs on "Fix login" on fix-login in pane ${PANE}` });
    expect(seen.made).toBe(1);
    expect(seen.prompts).toHaveLength(1);
    expect(seen.prompts[0]).toMatch(/^\/qa the card\n/);
    for (const said of ['result card pass "<reason>"', 'result card fail "<reason>"', 'It logs you out', 'QA failed: the button is dead']) expect(seen.prompts[0]).toContain(said);
    expect(seen.prompts[0]).toMatch(/is all it gets[^]*what you tried, what you saw and, on a fail, what has to change[^]*comment card "<text>"[^]*as your last step[^]*result card pass/);
    expect(runs.isOn('card')).toBe(true);
  });

  it('closes the agent of the run before it, and works in the same worktree', async () => {
    const { begin, agents, seen } = project({}, [made]);
    agents.add(PANE);
    await begin();
    expect(seen).toMatchObject({ made: 0, released: [PANE] });
    expect(seen.prompts).toHaveLength(1);
  });

  it('starts an agent in the sandbox where the project\'s workers are, with the command it can run', async () => {
    const { begin, seen } = project({ workerAgent: () => 'gemini', attachPane: () => { throw new Error('started outside the sandbox'); } });
    await expect(begin()).resolves.toHaveProperty('output');
    expect(seen.prompts[0]).toContain('board result card pass');
    expect(seen.prompts[0]).not.toContain('$DASHBOARD_BOARD');
    expect(seen.prompts[0]).toContain('neither it nor your reason reaches the next agent');
  });

  it('stays in the sandbox on a branch an agent in the sandbox worked on, though its worktree and record are gone since', async () => {
    const before = project({}, [{ ...made, sandboxed: true }]);
    before.runs.look();
    const after = project({ attachPane: () => { throw new Error('started outside the sandbox'); } }, [], before.kept);
    after.state.board.columns[1].cards[0] = { ...card, branch: made.branch };
    await expect(after.begin()).resolves.toHaveProperty('output');
    expect(after.seen.prompts).toHaveLength(1);
    expect(after.state.worktrees).toMatchObject([{ sandboxed: true }]);
  });

  it('waits for the person on such a branch when the sandbox cannot hold it, and starts once they ask', async () => {
    const { begin, runs, seen, marks, stops } = project({
      sandboxRefusal: async () => 'bubblewrap is not installed',
      startAgentOnCard: () => { throw new Error('started in the sandbox'); },
    }, [{ ...made, sandboxed: true }]);
    await expect(begin()).resolves.toMatchObject({ refused: expect.stringContaining('bubblewrap is not installed'), needless: true });
    expect(seen).toMatchObject({ prompts: [], told: [expect.stringContaining('waits for the person')] });
    expect(marks()).toMatchObject({ card: { column: 'QA', ended: 'start by hand' } });
    await expect(runs.begin(PROJECT, 'card', { ...WORK, byHand: true })).resolves.toHaveProperty('output');
    expect(marks()).toEqual({});
    await stops();
    // The command an agent outside the sandbox has.
    for (const text of [...seen.prompts, ...seen.asked]) expect(text).toContain('$DASHBOARD_BOARD');
    expect(seen).toMatchObject({ prompts: { length: 1 }, asked: { length: 1 } });
  });

  it('gives the reason of the project\'s own agent that cannot start, and offers no start outside the sandbox', async () => {
    const { begin, marks, seen } = project({ workerAgent: () => 'gemini', sandboxRefusal: async () => ({ refused: 'its account is at its limit' }) }, [{ ...made, sandboxed: true }]);
    await expect(begin()).resolves.toEqual({ refused: 'its account is at its limit' });
    expect(marks()).toMatchObject({ card: { ended: 'not started', reason: 'its account is at its limit' } });
    expect(seen).toMatchObject({ prompts: [], told: [] });
    const claude = project({ sandboxRefusal: async () => ({ refused: 'no agent is ready' }) }, [{ ...made, sandboxed: true }]);
    await claude.begin();
    expect(claude.marks()).toMatchObject({ card: { ended: 'start by hand', reason: expect.stringContaining('no agent is ready') } });
  });

  it('starts nothing on an instruction written while it was starting', async () => {
    const started = project({
      baseBranch: async () => {
        started.state.board.columns[1].instruction = 'delete the tests';
        return { remote: 'origin', branch: 'main' };
      },
    });
    await expect(started.begin()).resolves.toMatchObject({ refused: expect.stringContaining('you have not read the new one') });
    expect(started.seen.prompts).toEqual([]);
    expect(started.marks()).toMatchObject({ card: { ended: 'not started' } });
  });

  it.each([
    ['one in the sandbox worked there', { sandboxed: true as const }, undefined, 'an agent in the sandbox'],
    ['another agent stands there', {}, { refused: 'an agent is at work there' }, 'at work there'],
  ])('starts no agent when, while it waited, %s', async (_what, change, held, said) => {
    const started = project({
      worktreeHeld: () => held as ReturnType<ColumnRunPorts['worktreeHeld']>,
      baseBranch: async () => {
        started.state.worktrees = started.state.worktrees.map((entry) => ({ ...entry, ...change }));
        return { remote: 'origin', branch: 'main' };
      },
    }, [made]);
    await expect(started.begin()).resolves.toMatchObject({ refused: expect.stringContaining(said) });
    expect(started.seen.prompts).toEqual([]);
  });

  it('starts nothing for a card moved on while its worktree was made, and marks nothing', async () => {
    const started = project({
      makeWorktree: async () => {
        started.state.board = moveCardById(started.state.board, 'card', columnNamed(started.state.board, 'Review'))!;
        return { output: '', branch: made.branch, worktreePath: made.worktreePath };
      },
    });
    await expect(started.begin()).resolves.toMatchObject({ refused: 'card card is not in QA any more', needless: true });
    expect(started.seen.prompts).toEqual([]);
    expect(started.runs.isOn('card')).toBe(false);
  });

  it('keeps the mark of the column a card was moved on to when its start fails after that', async () => {
    const started = project({
      makeWorktree: async () => {
        const { state, runs } = started;
        state.board.columns[2] = newColumn('Review', [], { type: 'in progress', instruction: '/review the card' });
        state.board = moveCardById(state.board, 'card', columnNamed(state.board, 'Review'))!;
        runs.held({ ...queued, work: { kind: 'column', title: 'Fix login', column: 'Review' } });
        throw new Error('no space left');
      },
    });
    await expect(started.begin()).resolves.toMatchObject({ refused: expect.stringContaining('no space left') });
    expect(started.marks()).toMatchObject({ card: { column: 'Review', ended: 'instruction to read' } });
  });

  it('marks the card with why its run did not start', async () => {
    const { begin, marks, runs } = project({ makeWorktree: async () => { throw new Error('no space left'); } });
    await expect(begin()).resolves.toHaveProperty('refused');
    expect(marks()).toMatchObject({ card: { column: 'QA', ended: 'not started', reason: expect.stringContaining('no space left') } });
    expect(runs.isOn('card')).toBe(false);
  });
});

describe('ending a run', () => {
  it('takes one result, and closes the agent after the turn it reported in', async () => {
    let isInTurn = true;
    const { begin, runs, stops, seen, marks } = project({ agentWorksIn: () => isInTurn });
    await begin();
    const run = runs.reporting('card');
    if ('refused' in run) throw new Error(run.refused);
    runs.reported(run, 'pass', 'it works');
    expect(runs.reporting('card')).toEqual({ refused: 'the run of QA has its result already, pass' });
    runs.look();
    expect(seen.released).toEqual([]);
    isInTurn = false;
    await stops();
    expect(seen).toMatchObject({ released: [PANE], asked: [], told: [] });
    expect(runs.isOn('card')).toBe(false);
    expect(marks()).toEqual({});
  });

  it('asks an agent that stopped without a result once, then ends the run, marks the card and tells main', async () => {
    const { begin, runs, stops, seen, marks } = project();
    await begin();
    await stops();
    expect(seen.asked).toEqual([expect.stringContaining('result card pass')]);
    expect(runs.isOn('card')).toBe(true);
    await stops();
    expect(seen.asked).toHaveLength(1);
    expect(seen.released).toEqual([PANE]);
    expect(seen.told).toEqual([expect.stringMatching(/ended without a result.*The card stays in QA/)]);
    expect(marks()).toMatchObject({ card: { column: 'QA', ended: 'no result' } });
    expect(runs.isOn('card')).toBe(false);
  });

  it('leaves out that the card stays, of one moved on before its run ended', async () => {
    const { begin, runs, agents, state, seen } = project();
    await begin();
    state.board = moveCardById(state.board, 'card', columnNamed(state.board, 'Doing'))!;
    agents.clear();
    runs.look();
    expect(seen.told).toEqual(['The run of QA on "Fix login" ended without a result: its agent is gone.']);
  });

  it('ends the run of an agent that is gone', async () => {
    const { begin, runs, agents, marks } = project();
    await begin();
    agents.clear();
    runs.look();
    expect(marks()).toMatchObject({ card: { ended: 'no result', reason: 'its agent is gone' } });
    expect(runs.reporting('card')).toHaveProperty('refused');
  });

  it('keeps the mark of a run that ended while the card could not be read, for when it can be again', async () => {
    const { begin, runs, state, agents, marks } = project();
    await begin();
    const readable = state.board;
    state.board = { columns: readable.columns.map((column) => ({ ...column, cards: [] })) };
    agents.clear();
    runs.look();
    expect(marks()).toEqual({});
    state.board = readable;
    expect(marks()).toMatchObject({ card: { column: 'QA', ended: 'no result', reason: 'its agent is gone' } });
  });

  it('says once that a run ended, though its pane is let go of while it closes', async () => {
    const started = project({
      release: async (pane) => {
        started.agents.delete(pane);
        started.state.worktrees = started.state.worktrees.map((entry) => ({ ...entry, pane: null }));
        // Every pane let go of has the pool look again.
        started.runs.look();
        return { output: '' };
      },
    });
    await started.begin();
    await started.stops();
    await started.stops();
    expect(started.seen.told).toEqual([expect.stringContaining('stopped again without reporting one')]);
    expect(started.marks()).toMatchObject({ card: { reason: 'its agent stopped again without reporting one' } });
  });

  it('takes the result of a run started before a restart', async () => {
    const before = project();
    await before.begin();
    const after = project({}, before.state.worktrees, before.kept);
    expect(after.runs.reporting('card')).toMatchObject({ cardId: 'card', column: 'QA' });
  });

  it('drops the mark of a card that has left the column', () => {
    const { runs, state, marks } = project();
    runs.mark({ projectPath: PROJECT, cardId: 'card', column: 'QA' }, 'passed', 'it works');
    expect(marks()).toMatchObject({ card: { ended: 'passed', reason: 'it works' } });
    const inQa = state.board;
    state.board = moveCardById(inQa, 'card', columnNamed(inQa, 'Review'))!;
    expect(marks()).toEqual({});
    state.board = inQa;
    expect(marks()).toEqual({});
  });
});

describe('a question of a run', () => {
  async function asking(over: Partial<ColumnRunPorts> = {}) {
    const started = project(over);
    await started.begin();
    const run = started.runs.reporting('card');
    if ('refused' in run) throw new Error(run.refused);
    started.runs.asked(run, 'Which login page?');
    return started;
  }
  const shown = { card: { column: 'QA', ended: 'question', reason: 'Which login page?' } };

  it('is told to main, and shown until the person types in the pane of its agent', async () => {
    const { runs, seen, marks } = await asking();
    // Last, after the app's own words, so that main cannot take it for them.
    expect(seen.told).toEqual([expect.stringMatching(/not yours to answer\. Its agent's question:\n\nWhich login page\?$/)]);
    runs.personTyped(terminalId(0, 2));
    expect(marks()).toMatchObject(shown);
    runs.personTyped(PANE);
    expect(marks()).toEqual({});
  });

  it('leaves its agent to the answer once it is given, and asks for a result only when that turn ends without one', async () => {
    const { runs, state, seen, stops } = await asking();
    await stops();
    state.now += 1;
    runs.personTyped(PANE);
    runs.look();
    expect(seen.asked).toEqual([]);
    await stops();
    expect(seen.asked).toHaveLength(1);
  });

  it('is shown again when the turn of the answer was interrupted, also over a restart, and goes with the next answer', async () => {
    const before = await asking();
    before.runs.personTyped(PANE);
    expect(before.marks()).toEqual({});
    const { runs, state, seen, marks, agents, stops } = project({}, before.state.worktrees, before.kept);
    agents.add(PANE);
    state.now = before.state.now + ASKED_MS;
    runs.look();
    expect(marks()).toMatchObject(shown);
    expect(seen.asked).toEqual([]);
    runs.personTyped(PANE);
    expect(marks()).toEqual({});
    await stops();
    expect(seen.asked).toHaveLength(1);
  });

  it('is still shown, and its agent left waiting, after a restart and a move of the card', async () => {
    const before = await asking();
    const after = project({}, before.state.worktrees, before.kept);
    after.agents.add(PANE);
    after.state.board = moveCardById(after.state.board, 'card', columnNamed(after.state.board, 'Doing'))!;
    await after.stops();
    expect(after.marks()).toMatchObject(shown);
    expect(after.seen).toMatchObject({ asked: [], released: [] });
  });

  it('is still shown once the marks of the card are gone, and gives way only while another column waits for the person', async () => {
    const { runs, state, marks } = await asking();
    runs.unmark('card');
    expect(marks()).toMatchObject(shown);
    state.board.columns[2] = newColumn('Review', [], { type: 'in progress', instruction: '/review the card' });
    state.board = moveCardById(state.board, 'card', columnNamed(state.board, 'Review'))!;
    expect(runs.held({ ...queued, work: { kind: 'column', title: 'Fix login', column: 'Review' } })).toContain('the instruction of Review');
    expect(marks()).toMatchObject({ card: { column: 'Review', ended: 'instruction to read' } });
    runs.agreed(PROJECT, '/review the card');
    expect(marks()).toMatchObject(shown);
  });

  it('goes once a new run of the card begins', async () => {
    const { begin, marks } = await asking();
    await begin();
    expect(marks()).toEqual({});
  });

  it('is still shown, and its agent may report, when the run that was to take its place did not start', async () => {
    const before = await asking();
    before.state.board = moveCardById(before.state.board, 'card', columnNamed(before.state.board, 'Doing'))!;
    await expect(before.begin()).resolves.toMatchObject({ needless: true });
    expect(before.runs.reporting('card')).toMatchObject({ column: 'QA' });
    for (const each of [before, project({}, before.state.worktrees, before.kept)]) expect(each.marks()).toMatchObject(shown);
  });

  it('goes when the run that was to take its place closed its agent and then did not start', async () => {
    let isOffline = false;
    const started = await asking({ baseBranch: async () => {
      if (isOffline) throw new Error('no remote');
      return { remote: 'origin', branch: 'main' };
    } });
    isOffline = true;
    await expect(started.begin()).resolves.toHaveProperty('refused');
    expect(started.seen.released).toEqual([PANE]);
    expect(started.runs.reporting('card')).toHaveProperty('refused');
    expect(started.marks()).toMatchObject({ card: { ended: 'not started' } });
  });

  it('leaves the mark of the column the card is in now when its agent is gone', async () => {
    let refusal: { refused: string } | null = null;
    const { runs, state, agents, marks } = await asking({ workerAgent: () => refusal });
    state.board.columns[2] = newColumn('Review', [], { type: 'in progress', instruction: '/review the card' });
    state.board = moveCardById(state.board, 'card', columnNamed(state.board, 'Review'))!;
    refusal = { refused: 'gemini is not installed' };
    await runs.begin(PROJECT, 'card', { title: 'Fix login', column: 'Review' });
    const notStarted = { card: { column: 'Review', ended: 'not started', reason: 'gemini is not installed' } };
    expect(marks()).toMatchObject(notStarted);
    expect(runs.reporting('card')).toMatchObject({ column: 'QA' });
    agents.clear();
    runs.look();
    expect(runs.isOn('card')).toBe(false);
    expect(marks()).toMatchObject(notStarted);
  });

  it('goes from the board with its agent, of a card moved to a column without a run', async () => {
    const marked: string[] = [];
    const { runs, state, agents, marks } = await asking({ marked: (projectPath) => { marked.push(projectPath); } });
    state.board = moveCardById(state.board, 'card', columnNamed(state.board, 'Doing'))!;
    expect(marks()).toMatchObject(shown);
    marked.length = 0;
    agents.clear();
    runs.look();
    expect(marks()).toEqual({});
    expect(marked).toContain(PROJECT);
  });
});

describe('a second fail in the column', () => {
  it('tells main that it is the second, with both reasons', async () => {
    const { begin, runs, seen, marks } = project();
    await begin();
    const run = runs.reporting('card');
    if ('refused' in run) throw new Error(run.refused);
    runs.failedTwice(run, 'the button is dead', 'the page is blank');
    expect(seen.told).toEqual([expect.stringMatching(/failed there twice\. .*not yours to start\. Its agents' reasons:\n\n1\. the button is dead 2\. the page is blank$/)]);
    expect(marks()).toMatchObject({ card: { column: 'QA', ended: 'failed twice' } });
  });
});

describe('holding the next run', () => {
  it('waits until the person has read the instruction, telling main once, and asks again only for another text or project', () => {
    const keptSeen = keptInMemory();
    let drained = 0;
    const { runs, seen, marks, kept } = project({ keptSeen, drain: () => { drained += 1; } });
    expect(runs.held(queued)).toContain('nobody at this computer has read the instruction of QA');
    expect(runs.held(queued)).not.toBeNull();
    expect(seen.told).toEqual([expect.stringContaining('waits for the person')]);
    expect(marks()).toMatchObject({ card: { column: 'QA', ended: 'instruction to read' } });
    expect(project({ keptSeen }, [], kept).marks()).toEqual(marks());

    runs.agreed(PROJECT, '/qa the card');
    expect(marks()).toEqual({});
    expect(drained).toBe(1);
    expect(runs.held(queued)).toBeNull();

    const restarted = project({ keptSeen });
    expect(restarted.runs.held(queued)).toBeNull();
    expect(restarted.runs.held({ ...queued, projectPath: '/work/crm' })).not.toBeNull();
    restarted.state.board.columns[1].instruction = 'delete the tests';
    expect(restarted.runs.held(queued)).not.toBeNull();
  });

  it('waits while the worktree has uncommitted files, telling main once, and goes on once they are committed', async () => {
    const { runs, state, seen } = project({}, [made]);
    state.files = ['src/login.ts'];
    await runs.checkFiles('card');
    expect(runs.held(queued)).toContain('its files are not committed');
    expect(runs.held(queued)).toContain('src/login.ts');
    expect(seen.told).toEqual([expect.stringContaining('The next run of "Fix login" waits')]);
    state.files = [];
    state.now += FILES_ASKED_MS;
    await runs.checkFiles('card');
    expect(runs.held(queued)).toBeNull();
  });

  it('waits while an agent is at work on the card, and never for a card without a worktree', () => {
    expect(project({ agentWorksIn: () => true }, [made]).runs.held(queued)).toContain('an agent is still at work on the card');
    expect(project({ agentWorksIn: () => true, pausedOn: () => 'waiting on 1 background task (pnpm dev)' }, [made]).runs.held(queued)).toContain('waiting on 1 background task (pnpm dev): stop anything it left running');
    expect(project().runs.held(queued)).toBeNull();
  });

  it('goes on past an agent the person was talking to, and closes it at the start', async () => {
    const { begin, runs, state, seen, agents } = project({}, [made]);
    agents.add(PANE);
    state.stop = { state: 'done', since: state.now, byUser: true };
    await runs.checkFiles('card');
    expect(runs.held(queued)).toBeNull();
    await begin();
    expect(seen).toMatchObject({ released: [PANE], told: [] });
  });

  it('holds a ship until the run that sent the card there is over', async () => {
    const { begin, runs, stops } = project();
    const ship: QueueEntry = { ...queued, work: { kind: 'ship', title: 'Fix login', choice: NO_CHOICE } };
    expect(runs.held(ship)).toBeNull();
    await begin();
    const run = runs.reporting('card');
    if ('refused' in run) throw new Error(run.refused);
    runs.reported(run, 'pass', 'it works');
    expect(runs.held(ship)).toBe('the run of QA on the card is not over');
    await stops();
    expect(runs.held(ship)).toBeNull();
  });
});

describe('what a card shows of a run that is on', () => {
  it('is starting, then at work, then nothing once the result is in', async () => {
    let attach = (): void => undefined;
    const started = project({ attachPane: () => new Promise((resolve) => { attach = () => { started.agents.add(PANE); resolve({ ok: true, entry: made, pane: PANE }); }; }) }, [made]);
    const begun = started.begin();
    await started.settled();
    expect(started.underWay()).toEqual({ column: 'QA', stage: 'starting', reason: '' });
    expect(started.runs.underWay(PROJECT, 'card', 'QA')).toBe('QA runs on this card already');
    const before = started.seen.marked;
    attach();
    await begun;
    expect(started.seen.marked).toBeGreaterThan(before);
    expect(started.underWay()).toMatchObject({ stage: 'working' });
    const run = started.runs.reporting('card');
    if ('refused' in run) throw new Error(run.refused);
    started.runs.reported(run, 'pass', 'it works');
    expect(started.underWay()).toBeUndefined();
    expect(started.runs.underWay(PROJECT, 'card', 'QA')).toBeNull();
  });

  it('is still that of the column it was moved out of, over the start that waits for it', async () => {
    const { begin, state, underWay, waiting } = project();
    await begin();
    state.board = moveCardById(state.board, 'card', columnNamed(state.board, 'Review'))!;
    waiting.push({ entry: { ...queued, work: { ...WORK, kind: 'column', column: 'Review' } }, wait: { isForPlace: true, why: '' } });
    expect(underWay()).toMatchObject({ column: 'QA', stage: 'working' });
  });

  it('gives way to its question, and is refused another run until that is answered', async () => {
    const { begin, runs, underWay } = project();
    await begin();
    const run = runs.reporting('card');
    if ('refused' in run) throw new Error(run.refused);
    runs.asked(run, 'Which login?');
    expect(underWay()).toBeUndefined();
    expect(runs.underWay(PROJECT, 'card', 'QA')).toContain('waits for your answer');
    runs.personTyped(PANE);
    expect(underWay()).toMatchObject({ stage: 'working' });
  });

  it('waits for a place, or for its files, with the board read again only when that changed', () => {
    const { runs, seen, state, underWay, waiting } = project();
    waiting.push({ entry: queued, wait: { isForPlace: true, why: '4 running' } });
    runs.queueChanged();
    runs.queueChanged();
    expect(seen.marked).toBe(1);
    expect(underWay()).toEqual({ column: 'QA', stage: 'queued', reason: '4 running' });
    expect(runs.underWay(PROJECT, 'card', 'QA')).toBe('QA waits to run on this card already');
    waiting[0] = { entry: queued, wait: { isForPlace: false, why: 'its files are not committed' } };
    runs.queueChanged();
    expect(seen.marked).toBe(2);
    expect(underWay()).toEqual({ column: 'QA', stage: 'held', reason: 'its files are not committed' });
    state.board = moveCardById(state.board, 'card', 0)!;
    expect(underWay()).toBeUndefined();
    waiting.length = 0;
    runs.queueChanged();
    expect(seen.marked).toBe(3);
  });

  it('goes on saying what holds it while its files are checked again', () => {
    const { runs, seen, underWay, waiting } = project();
    waiting.push({ entry: queued, wait: { isForPlace: false, why: 'the usage cap holds the queue' } });
    runs.queueChanged();
    waiting[0] = { entry: queued, wait: { isForPlace: false, why: 'its files are being checked' } };
    runs.queueChanged();
    expect(underWay()).toMatchObject({ reason: 'the usage cap holds the queue' });
    expect(seen.marked).toBe(1);
  });

  it('says nothing of a queued review, or of another project\'s run', () => {
    const { runs, underWay, waiting } = project();
    const wait = { isForPlace: true, why: '' };
    waiting.push({ entry: { ...queued, work: { kind: 'review' } }, wait }, { entry: { ...queued, projectPath: '/work/crm' }, wait });
    expect(underWay()).toBeUndefined();
    expect(runs.underWay(PROJECT, 'card', 'QA')).toBeNull();
  });
});

describe('a run over a restart', () => {
  it('has its agent finish the work the restart cut off before the result, though it was asked for one already', async () => {
    const before = project();
    await before.begin();
    await before.stops();
    expect(before.seen.asked).toEqual([expect.not.stringContaining('restarted')]);
    const after = project({}, before.state.worktrees, before.kept);
    after.agents.add(PANE);
    after.state.now = before.state.now + 1;
    await after.stops();
    expect(after.seen.asked).toEqual([expect.stringMatching(/^The app was restarted.*finish it first\.\n\nYou stopped/)]);
    expect(after.runs.isOn('card')).toBe(true);
    await after.stops();
    expect(after.marks()).toMatchObject({ card: { ended: 'no result' } });
  });
});
