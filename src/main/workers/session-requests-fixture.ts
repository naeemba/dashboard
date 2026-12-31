import path from 'node:path';
import { sessionRequests } from './session-requests';
import type { SessionPorts, WorkerStart } from './session-ports';
import { noticeText } from '../messages/notice';
import { paneFromId, paneLabel } from '../../shared/panes/terminals';
import { agentAtWorkIn } from '../panes/agent-in-worktree';
import { keptInMemory } from '../testing/kept-state';
import { workerStops } from './worker-stops';

// The session command's fake app for session-requests.test.ts and session-landed.test.ts.

// The `pane status` line a notice of the worker in `id` carries, in the state it was told in.
export const rowOf = (id: string, state = 'done') => `${id}\t${paneLabel(paneFromId(id).index)}\t${state}\t/work/api`;

// The session command over these ports, its pool past a restart: before it, every `pane run` waits
// for the restored panes to be counted (workers-decision-11).
export function readyRequests(ports: SessionPorts) {
  const answer = sessionRequests(ports);
  answer.pool.ready();
  // A closed pane is forgotten and dropped, in the order of core.ts's dropPane.
  const { close } = ports;
  ports.close = async (id) => {
    answer.forget(id);
    const closed = await close(id);
    await answer.dropped(id);
    return closed;
  };
  return answer;
}

// One project, api, in slot 2, with main open and nothing else until a test opens a worker.
export function project(overrides: Partial<SessionPorts> = {}, kept = keptInMemory()) {
  const open = [0];
  const agents = new Set<string>(['2:0']);
  // Main's record of its workers and whose main dispatched each, which core.ts keeps: added by a run,
  // gone with the agent or the pane.
  const workers = new Map<string, string>();
  const started: ({ id: string } & WorkerStart)[] = [];
  const closed: string[] = [];
  const marked: string[] = [];
  const turnsEnded: string[] = [];
  const removed: string[] = [];
  const told: string[] = [];
  // The told messages taken back, by their place in `told`.
  const withdrawn: string[] = [];
  // The notices written down before they are told, by the key each has; a told or withdrawn one is gone.
  const drafts = new Map<string, string>();
  let draftsWritten = 0;
  // The panes the person typed a prompt of their own into.
  const personTyped: string[] = [];
  // Each worker's report given to a main, which starts the count between the two again.
  const reportsGiven: string[] = [];
  const typed: string[] = [];
  // What went into a pane bare, handing it to no main.
  const prompted: string[] = [];
  const released: string[] = [];
  // The sessions the watchdog interrupted.
  const interrupted: string[] = [];
  // The panes with the keyboard, and each card a pane's worktree is for that is finished.
  const keyboard = new Set<string>();
  const finishedCards = new Map<string, string>();
  const ports: SessionPorts = {
    slotOf: (directory) => (directory.startsWith('/work/api') ? 2 : -1),
    slotOfProject: (projectPath) => (projectPath === '/work/api' ? 2 : -1),
    projectPath: (slot) => (slot === 2 ? '/work/api' : undefined),
    openSlots: () => [{ slot: 2, name: 'api' }],
    findProject: (word) => ({ ok: false, message: `no project is called ${word}` }),
    openProject: async () => 2,
    openPanes: () => open,
    agentIn: (id) => agents.has(id),
    inTurn: () => false,
    busyWith: (id) => (agents.has(id) ? 'an agent' : null),
    directoryOf: () => '/work/api',
    dispatcherOf: (id) => workers.get(id),
    agentHearing: () => undefined,
    agentAt: () => undefined,
    askerOf: () => undefined,
    workerAgent: () => null,
    open: async () => {
      const index = open.length;
      open.push(index);
      return { index };
    },
    startWorker: async (id, start) => {
      agents.add(id);
      workers.set(id, start.dispatcherPath);
      started.push({ id, ...start });
      return { output: '' };
    },
    close: async (id) => {
      closed.push(id);
      agents.delete(id);
      workers.delete(id);
      open.splice(open.indexOf(paneFromId(id).index), 1);
      return { output: '' };
    },
    mark: (id, state) => { marked.push(`${id} ${state}`); },
    limited: (id, state) => { marked.push(`${id} ${state ?? 'off the limit'}`); },
    turnEnded: (id) => { turnsEnded.push(id); },
    reported: () => undefined,
    send: async (id, text, dispatcherPath) => {
      typed.push(`${id} ${text}`);
      const handed = agents.has(id);
      if (handed) workers.set(id, dispatcherPath);
      return { output: `typed into ${id}`, handed };
    },
    prompt: (id, text) => { prompted.push(`${id} ${text}`); return null; },
    model: async (id, name) => ({ output: `${id} runs on ${name} now` }),
    tell: (slot, notice) => String(told.push(`${slot} ${noticeText(notice)}`) - 1),
    tellProject: (projectPath, notice) => { told.push(`${ports.slotOf(projectPath)} ${noticeText(notice)}`); },
    draft(slot, text) {
      const key = `draft-${++draftsWritten}`;
      drafts.set(key, `${slot} ${text}`);
      return key;
    },
    tellDraft(slot, key, text) {
      drafts.delete(key);
      return String(told.push(`${slot} ${text}`) - 1);
    },
    gaveReport: (id, slot) => { reportsGiven.push(`${id} to ${slot}`); },
    personTyped: (id) => { personTyped.push(id); },
    withdraw: (slot, messageId) => { if (!drafts.delete(messageId)) withdrawn.push(`${slot} ${messageId}`); },
    cardWorktree: (_projectPath, cardId) => ({ 'card-1': '/work/api.worktrees/card-one', 'card-3': '/work/api.worktrees/card-three' })[cardId],
    // The app's own answer, over this fake's panes and folders as the test left them.
    agentAtWorkIn: (worktree, except) => agentAtWorkIn(worktree, { ...ports, ids: open.map((index) => `2:${index}`) }, except),
    makeWorktree: async () => ({ worktreePath: '/work/api.worktrees/fix-the-tests' }),
    makeCardWorktree: async (_projectPath, cardId) => (cardId === 'card-9' ? { refused: 'card card-9 is not on the board' } : { worktreePath: `/work/api.worktrees/${cardId}`, toSetUp: 'pnpm install' }),
    setUpLeft: () => undefined,
    markThrowaway: async () => undefined,
    // api-mr174 is a sibling worktree, x one nested in the checkout, packages/web a folder of it.
    // The command resolves --in against the caller's folder, so on Windows these are C:\work\... too.
    checkRunFolder: async (_projectPath, folder) => {
      const worktrees = ['/work/api-mr174', '/work/api.worktrees/card-one', '/work/api/.claude/worktrees/x'].map((each) => path.resolve(each));
      if (worktrees.includes(folder)) return { worktree: folder };
      return folder === path.resolve('/work/api/packages/web') ? { worktree: undefined } : { refused: `${folder} is not a folder` };
    },
    holdsWorktree: (folder) => /[\\/](api-mr174|api\.worktrees[\\/][^\\/]+|\.claude[\\/]worktrees[\\/][^\\/]+)$/.test(folder),
    exists: () => true,
    prune: async () => undefined,
    unfinished: async () => null,
    merged: async () => false,
    branch: async () => 'main',
    removeWorktree: async (worktreePath, projectPath) => { removed.push(`${worktreePath} from ${projectPath}`); },
    hasKeyboard: (id) => keyboard.has(id),
    finishedCard: (id) => finishedCards.get(id) ?? null,
    paneCard: () => undefined,
    openPullRequests: () => Promise.resolve([]),
    modelOf: () => null,
    taskNameOf: () => undefined,
    released: (id, reason, output) => { released.push(`${id} ${reason}: ${output}`); },
    threwAway: (id, said, projectPath) => { released.push(`${id} dropped: ${said} (${projectPath})`); },
    log: () => undefined,
    realPath: (folder) => folder,
    pool: {
      saved: { next: 1, entries: [] },
      save: () => undefined,
      cap: () => ({ project: 4, total: 8 }),
      budget: () => null,
      board: () => null,
      drainBoard: () => null,
      friction: () => undefined,
      status: () => undefined,
      now: () => Date.parse('2026-11-26T12:00:00Z'),
      beginCard: async () => ({ refused: 'no card starts here' }),
      move: async () => ({ refused: 'no card moves here' }),
      gone: () => undefined,
      runHeld: () => null,
      look: () => undefined,
      personTyped: () => undefined,
      queueChanged: () => undefined,
      alive: () => true,
    },
    stallMinutes: () => 20,
    interrupt: (id) => { interrupted.push(id); },
    shellsAlive: () => null,
    lastWorkflowRun: () => null,
    jobsWaiting: () => [],
    stops: workerStops(kept, (id) => ({ projectPath: '/work/api', index: paneFromId(id).index })),
    hooksLeft: () => new Map(),
    hookHeard: () => undefined,
    ...overrides,
  };
  const answer = readyRequests(ports);
  const ask = (commandArguments: string[], directory = '/work/api') => answer({ directory, args: commandArguments });
  return { ports, answer, ask, open, agents, workers, started, closed, marked, turnsEnded, removed, told, withdrawn, drafts, personTyped, reportsGiven, typed, prompted, released, keyboard, finishedCards, interrupted };
}
