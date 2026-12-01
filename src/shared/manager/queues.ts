import { duration, timeOf } from '../app/age';
import { queuedRows, type QueuedWorker } from '../workers/worker-roster';

// The manager's queues screen (docs/manager): every project's queued pane starts, then the machine's
// jobs. What it lists is what `pane queue` and `job list` read; the rows' text and order, and what
// Enter and the withdraw key take on one, are decided here. The view (queues-view.ts) is wiring.

// The pane pool's queue as `pane queue` has it: the entries in the order they start, each with its own
// reason to wait, and what holds every entry, its `held:` line, or null.
export type QueueStanding = { entries: QueuedWorker[]; held: string | null };

// A job as `job list` reads it (jobs.ts's listedJobs), in its order. `place` is a queued job's `2nd`,
// `waits` why it has not started, `ended` how a done one ended, in `job list`'s words.
export type ListedJob = {
  id: string;
  state: 'queued' | 'running' | 'done';
  command: string;
  folder: string;
  // The panes that registered it.
  panes: string[];
  queuedAt: string;
  startedAt: string | null;
  endedAt: string | null;
  log: string;
  place: string | null;
  waits: string | null;
  ended: string | null;
};

// How many finished jobs the screen lists, the newest: `job list` keeps more (DONE_KEPT).
export const DONE_SHOWN = 5;

// What a row is: a queued start, withdrawn through pane.unqueue as its main (dispatcher), or a job,
// whose log Enter opens and which the withdraw key cancels through job.cancel while not done.
export type QueuesTarget =
  | { kind: 'start'; id: string; dispatcher: number }
  | { kind: 'job'; job: ListedJob };

export type QueuesRow = { key: string; name: string; detail: string; target: QueuesTarget };

export type QueuesScreen = { starts: QueuesRow[]; held: string | null; jobs: QueuesRow[] };

// Each with only its own reason beside it, as `pane queue` prints it: the held line says the rest.
function startRows({ entries }: QueueStanding): QueuesRow[] {
  return queuedRows(entries).map((row, at) => ({
    ...row, target: { kind: 'start', id: entries[at].id, dispatcher: entries[at].dispatcher },
  }));
}

const between = (from: string | null, to: string | null): string | null => {
  const start = from === null ? undefined : timeOf(from);
  const end = to === null ? undefined : timeOf(to);
  return start === undefined || end === undefined ? null : duration(end - start);
};

// Times on a running or queued job are clock times, not ages: the screen redraws on a change, not on a
// timer, and `running 2m` would still say so an hour later.
function jobDetail(job: ListedJob, clock: (time: string) => string): string {
  const waited = between(job.queuedAt, job.startedAt);
  const timing = {
    queued: [`queued at ${clock(job.queuedAt)}`, job.waits === null ? '' : `waits: ${job.waits}`],
    running: [waited === null ? '' : `waited ${waited}`, job.startedAt === null ? '' : `running since ${clock(job.startedAt)}`],
    done: [job.ended ?? '', waited === null ? '' : `waited ${waited}`, job.endedAt === null ? '' : `ended at ${clock(job.endedAt)}`],
  }[job.state];
  return [...timing, `pane ${job.panes.join(',')}`, job.folder, job.command].filter(Boolean).join(' · ');
}

// In `job list`'s order already: only the finished are cut, to the newest DONE_SHOWN.
function jobRows(jobs: readonly ListedJob[], clock: (time: string) => string): QueuesRow[] {
  let done = 0;
  const shown = jobs.filter((job) => job.state !== 'done' || (done += 1) <= DONE_SHOWN);
  return shown.map((job) => ({
    key: `job:${job.id}`,
    name: `${job.id} ${job.state === 'queued' ? `queued ${job.place ?? ''}`.trim() : job.state}`,
    detail: jobDetail(job, clock),
    target: { kind: 'job', job },
  }));
}

// The screen: the starts in the order they start and the held line under them, then the jobs running,
// queued in their order, and the newest DONE_SHOWN finished. `clock` writes a stored time as the hour
// and minute.
export function queuesScreen(standing: QueueStanding, jobs: readonly ListedJob[], clock: (time: string) => string): QueuesScreen {
  return { starts: startRows(standing), held: standing.entries.length === 0 ? null : standing.held, jobs: jobRows(jobs, clock) };
}

// What the withdraw key takes on the selected row: the start to unqueue, the job to cancel, or why not.
export function withdrawOf(row: QueuesRow | undefined): QueuesTarget | { refused: string } {
  if (row === undefined) return { refused: 'Nothing is selected to withdraw.' };
  if (row.target.kind === 'job' && row.target.job.state === 'done') return { refused: `${row.target.job.id} has finished; only a queued or running job is cancelled.` };
  return row.target;
}
