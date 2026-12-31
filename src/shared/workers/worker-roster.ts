import type { WorkerState } from '../app/bridge';
import type { SearchRow } from '../app/fuzzy';
import { paneFromId, paneLabel } from '../panes/terminals';
import { cacheWarmth, type CacheUse } from '../usage/cache-warmth';
import { PAUSE_CEILING_MS } from './done-report';

// The workers a main session dispatched, as the Claude screen's status line counts them and its
// workers popup lists them. Main builds the list from what `pane list` already reads
// (session-lines.ts); the decisions about it are here so both ends agree.

// `limited` is one waiting out the usage limit (usage-limit.ts).
export type WorkerStatus = 'working' | 'stalled' | 'paused' | 'limited' | 'blocked' | 'done' | 'idle';

// What a worker's Stop hook said its session still waits on: background tasks in flight (shells,
// subagents, monitors, workflows) and wakeups scheduled (CronCreate, ScheduleWakeup, /loop). Claude
// Code's StopHookInput carries both as `background_tasks` and `session_crons`; an older one, neither.
// `tasks` names each background task, its command or else its description, one line each, so a pause
// says what it waits on (`pnpm dev`, `pr wait 12`) and not only how many; a hook from before it, none.
// `shells` counts the shell and monitor tasks among them, each a process of the session's, and
// `workflows` names the workflow tasks by id. The watchdog reads both (watchdog.ts); a hook from before
// them sends neither.
export type StopWaiting = {
  background: number; scheduled: number; tasks?: readonly string[]; shells?: number; workflows?: readonly string[];
};

// Anything in either is a turn that ends to be woken again, not the worker done. A stop that did not
// say is not a pause.
export function isPaused(waiting: StopWaiting | undefined): waiting is StopWaiting {
  return waiting !== undefined && (waiting.background > 0 || waiting.scheduled > 0);
}

// A stop's waits with the dashboard jobs the worker registered and waits on added, as background tasks
// named `job <id> (<command>)`: the app types each one's result into the worker when it ends, so its
// turn ending is a pause, and one counted with its CI waits below (session-requests.ts's sureWakes).
export function withJobs(waiting: StopWaiting | undefined, jobs: readonly string[]): StopWaiting | undefined {
  if (jobs.length === 0) return waiting;
  const said = waiting ?? { background: 0, scheduled: 0 };
  return { ...said, background: said.background + jobs.length, tasks: [...(said.tasks ?? []), ...jobs] };
}

// A pause whose every background task is one of its own `pr wait` or `pr land` runs still waiting on
// the checks, queued or running (`ciWaits`, pane.ci-wait), or one of its jobs (withJobs): a scheduled
// wake-up beside them is no work.
// The pool gives its slot back (holdsSlot), and no ceiling ends it, since the wait ends in the
// worker's wake whenever CI does: new-crm's main was told twice in an hour of a worker "paused 30
// minutes" while its checks sat queued behind the one self-hosted runner (workers-decision-15).
export function pausedOnlyOnCi(waiting: StopWaiting | undefined, ciWaits: number): boolean {
  return isPaused(waiting) && ciWaits > 0 && waiting.background <= ciWaits;
}

// A pause that began at `since` still counts as the worker at work: its turn ended to be woken by
// its own checks, so its pane and worktree are not free. Only up to the pause ceiling, past which
// main is told anyway (stop-notices.ts), so a pause nothing wakes does not hold them forever, unless
// it waits only on CI (pausedOnlyOnCi), which always wakes it. The pause notice reads only
// pausedOnlyOnCi, since its timer has measured the ceiling already. It answers apart from holdsSlot
// (pane-pool.ts) on purpose: a pause only on `pr wait` gives its slot back but keeps its worktree,
// where the wait runs (ship-decision-9).
export function pausedAtWork(waiting: StopWaiting | undefined, since: number, now: number, ciWaits: number): boolean {
  return isPaused(waiting) && (now - since < PAUSE_CEILING_MS || pausedOnlyOnCi(waiting, ciWaits));
}

export const counted = (count: number, one: string): string => `${count} ${one}${count === 1 ? '' : 's'}`;

// `waiting on 2 background tasks (pnpm dev; pr wait 12) and 1 wakeup`, as `pane list`, the workers
// popup and a column's waiting run say a pause.
export function waitingText(waiting: StopWaiting): string {
  const named = waiting.tasks !== undefined && waiting.tasks.length > 0 ? ` (${waiting.tasks.join('; ')})` : '';
  const parts = [
    waiting.background > 0 ? `${counted(waiting.background, 'background task')}${named}` : '',
    waiting.scheduled > 0 ? counted(waiting.scheduled, 'wakeup') : '',
  ].filter(Boolean);
  return `waiting on ${parts.join(' and ')}`;
}

export type DispatchedWorker = {
  id: string;
  // The slot whose main ran it, which is another project's for a pane claimed with --project.
  dispatcher: number;
  // The project whose page the pane is on, and the worker's session name.
  project: string;
  name: string;
  // The name main gave its pane (terminals.ts's startName), else the first words of its prompt.
  about: string;
  status: WorkerStatus;
  // What the row says in place of the status: what a paused worker waits on, as waitingText says it,
  // how long a stalled one has been silent, as `pane list` says it (stall.ts), or until when a limited
  // one waits.
  detail?: string;
  // When a stalled one went silent, its last hook, for the manager's Needs you.
  silentSince?: number;
};

// The order the count and the popup give the states in: what still runs first, what is finished last.
const ORDER: readonly WorkerStatus[] = ['working', 'stalled', 'paused', 'limited', 'blocked', 'done', 'idle'];

// What a worker is doing now. Its agent gone, it is idle whatever its hooks last said: the pane is a
// shell again. Running, a pause if its Stop hook said it waits on something, else its hooks' last
// word; none yet is the agent at work. Stalled is that worker silent too long, which main reads off
// its stall clock (workers-decision-13).
export function workerStatus(agentRunning: boolean, said: WorkerState | undefined, paused = false): WorkerStatus {
  if (!agentRunning) return 'idle';
  if (paused) return 'paused';
  return said === 'blocked' || said === 'done' ? said : 'working';
}

// The status line's button: `3 workers: 2 working, 1 done`, the states in ORDER and only those with a
// worker in them, then `· 2 queued` for the starts waiting in the pane pool. Empty when there are
// neither, and the button is not drawn.
export function workerCount(workers: readonly DispatchedWorker[], queued = 0): string {
  const counts = ORDER.flatMap((status) => {
    const count = workers.filter((worker) => worker.status === status).length;
    return count === 0 ? [] : [`${count} ${status}`];
  });
  return [
    workers.length === 0 ? '' : `${counted(workers.length, 'worker')}: ${counts.join(', ')}`,
    queued === 0 ? '' : `${queued} queued`,
  ].filter(Boolean).join(' · ');
}

// The popup's heading: the count, then only the keys its rows answer, Enter for a worker and the
// withdraw key (`withdrawKey`, null when unbound) for a queued start.
export function workersHeading(workers: readonly DispatchedWorker[], queued: number, withdrawKey: string | null): string {
  const count = workerCount(workers, queued);
  if (!count) return 'No worker is open';
  return [
    count,
    workers.length === 0 ? '' : 'Enter goes to one',
    queued === 0 || withdrawKey === null ? '' : `${withdrawKey} withdraws a queued one`,
  ].filter(Boolean).join(' · ');
}

// The popup's rows: the states in ORDER, each in the order main gave them. Choosing one answers with
// its pane id. A worker whose session has used the prompt cache says whether it is still warm, from
// `caches` (the usage sweep's). Its name leads with what it is about, as every pane label does.
export function workerRows(workers: readonly DispatchedWorker[], caches: Readonly<Record<string, CacheUse>>, now: number): SearchRow<string>[] {
  return workers.toSorted((one, other) => ORDER.indexOf(one.status) - ORDER.indexOf(other.status)).map((worker) => {
    const cache = caches[worker.id];
    return {
      name: `${worker.project} · ${paneLabel(paneFromId(worker.id).index, undefined, worker.about || undefined)}`,
      detail: [worker.detail ?? worker.status, cache && cacheWarmth(cache, now).text].filter(Boolean).join(' · '),
      choice: worker.id,
    };
  });
}

// A start waiting in the pane pool's queue (workers-decision-11), listed under its main's workers.
// `place` is where it stands in the whole queue, `2nd`: the cap is the app's, so other mains' entries
// ahead of it count. `about` is what `pane queue` says it starts and `title` the same in a few words
// (a card's title, a prompt's head), `waits` its own reason to wait, which
// what holds every entry (QueueStanding's `held`) stands in for when it has none.
export type QueuedWorker = { id: string; dispatcher: number; project: string; place: string; about: string; title: string; waits: string | null };

// The gate that holds every entry: the app restarting, the total cap, the usage cap `dashboard budget`
// holds to, or Claude's usage limit.
export type HoldKind = 'restart' | 'cap' | 'budget' | 'limit';

// The pane pool's queue as `pane queue` has it: the entries in the order they start, each with its own
// reason to wait, and what holds every entry, its `held:` line and which gate that is, or null.
export type QueueStanding = { entries: QueuedWorker[]; held: string | null; heldBy: HoldKind | null };

// The popup's queued rows, in the order main gave them, which is the order they start. Keyed by the
// entry's id, which the withdraw key hands to pane.unqueue; they have no pane for Enter to go to.
export function queuedRows(queued: readonly QueuedWorker[]): { key: string; name: string; detail: string }[] {
  return queued.map((entry) => ({
    key: entry.id,
    name: `${entry.project} · ${entry.id}`,
    detail: [`${entry.place} in line`, entry.waits ?? '', entry.about].filter(Boolean).join(' · '),
  }));
}

// What the withdraw key takes on the popup's highlighted row: the queued start it is, or why not.
export function withdrawTarget(queued: readonly QueuedWorker[], rowKey: string | undefined): { id: string } | { refused: string } {
  const entry = queued.find((each) => each.id === rowKey);
  return entry === undefined
    ? { refused: 'Only a queued start is withdrawn; a running worker is released with pane release.' }
    : { id: entry.id };
}
