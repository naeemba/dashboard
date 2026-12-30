import type { AgentPick } from '../../shared/agents/agent-pick';
import type { WorktreeEntry } from '../../shared/app/bridge';
import { columnNamed, moveCardById, newColumn, type Board, type Card } from '../../shared/board/board';
import { terminalId } from '../../shared/panes/terminals';
import type { QueuedStart } from '../actions/pane/queue';
import { keptInMemory } from '../testing/kept-state';
import { STOP_SETTLE_MS, type QueueEntry } from '../workers/pane-pool';
import type { WorkerStop } from '../workers/worker-stops';
import { columnRuns, type ColumnRunPorts } from './column-runs';
import { seenInstructions } from './seen-instructions';

// The columns' runs of one project over fakes, for the tests of column-runs.ts.

export const PROJECT = '/work/api';
export const WORK = { title: 'Fix login', column: 'QA' };
export const PANE = terminalId(0, 1);
export const card: Card = { id: 'card', title: 'Fix login', notes: 'It logs you out', priority: 'medium', parent: null };
export const made: WorktreeEntry = { cardId: 'card', title: 'Fix login', projectPath: PROJECT, branch: 'fix-login', worktreePath: '/work/api.worktrees/fix-login', pane: 1, startedAt: '', reviewing: false };
export const queued: QueueEntry = { id: 'q1', dispatcherPath: PROJECT, projectPath: PROJECT, cardId: 'card', after: null, returnTo: { from: 'Doing', into: 'QA' }, queuedAt: '', work: { kind: 'column', ...WORK } };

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
export function project(over: Partial<ColumnRunPorts> = {}, worktrees: WorktreeEntry[] = [], kept = keptInMemory()) {
  const state = { board: boardInQa(), worktrees, now: 1_000_000, stop: undefined as WorkerStop | undefined, files: [] as string[] };
  const seen = { made: 0, prompts: [] as string[], asked: [] as string[], released: [] as string[], told: [] as string[], marked: 0, models: [] as (string | null)[], picks: [] as (AgentPick | undefined)[] };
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
    movedPast: () => undefined,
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
    startAgentOnCard: async (_projectPath, _cardId, prompt, pick) => { seen.prompts.push(prompt); seen.picks.push(pick); putAgent(); return { output: '' }; },
    attachPane: async (_entry, _slot, prompt, { model }) => { seen.prompts.push(prompt); seen.models.push(model); putAgent(); return { ok: true, entry: made, pane: PANE }; },
    sit: async (_projectPath, id, _from, to) => { state.board = moveCardById(state.board, id, columnNamed(state.board, to)) ?? state.board; return null; },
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
