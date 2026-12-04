import { duration, relativeAge, timeOf } from '../../shared/app/age';
import { baseName } from '../../shared/app/base-name';
import { shortEnding } from '../../shared/jobs/job-result';
import type { ListedJob } from '../../shared/jobs/listed-job';
import { paneFromId, paneLabel } from '../../shared/panes/terminals';
import type { QueueStanding } from '../../shared/workers/worker-roster';
import { jobState, type JobState } from '../chat/chat-job';

// The manager's queues screen (docs/manager): every project's queued pane starts, then the machine's
// jobs, each in groups by where they stand. What it lists is what `pane queue` and `job list` read; the
// rows' columns, groups and order, and what Enter and the withdraw key take on one, are decided here.
// The view (queues-view.ts) draws.

// How many finished jobs the screen lists, the newest: `job list` keeps more (DONE_KEPT).
export const DONE_SHOWN = 5;

// How much of a worktree's name and a command a row shows before an ellipsis; the selected row has both
// whole under it.
export const WORKTREE_SHOWN = 18;
export const COMMAND_SHOWN = 72;

// What a row is: a queued start, withdrawn through pane.unqueue as you, or a job,
// whose log Enter opens and which the withdraw key cancels through job.cancel while not done.
export type QueuesTarget =
  | { kind: 'start'; id: string }
  | { kind: 'job'; job: ListedJob };

// A row's columns: the job card's mark, the project and worktree, the command, then the figures right
// aligned: how a failed job failed, how long it ran or has waited, when it ended, and the pane, dimmed.
// `detail` is what the selected row shows under it.
export type QueuesRow = {
  key: string; mark: JobState; place: string; command: string;
  failure: string; elapsed: string; ago: string; pane: string;
  detail: string[]; target: QueuesTarget;
};

export type QueuesGroup = { heading: string; rows: QueuesRow[] };

// A group with no rows is left out: an empty section is the view's one quiet line.
export type QueuesScreen = { held: string | null; starts: QueuesGroup[]; jobs: QueuesGroup[] };

const cut = (text: string, limit: number): string => (text.length > limit ? `${text.slice(0, limit - 1)}…` : text);

// A job's project and worktree by name, `api · fix-the-bug`: the project alone when it ran in the
// project's own checkout.
export function placeOf(job: Pick<ListedJob, 'project' | 'worktree'>): string {
  const project = baseName(job.project);
  return job.worktree === job.project ? project : `${project} · ${cut(baseName(job.worktree), WORKTREE_SHOWN)}`;
}

// The command without the `cd <folder> &&` an agent puts before it, the folder being a column of its
// own, cut to COMMAND_SHOWN.
export function shownCommand(command: string): string {
  return cut(command.replace(/^(?:cd\s+(?:"[^"]*"|'[^']*'|\S+)\s*&&\s*)+/, ''), COMMAND_SHOWN);
}

const between = (from: string | null, to: string | number | null): string => {
  const start = from === null ? undefined : timeOf(from);
  const end = typeof to === 'number' ? to : to === null ? undefined : timeOf(to);
  return start === undefined || end === undefined ? '' : duration(end - start);
};

// A job's times at `now`: what a finished job ran, a running one has run and a queued one has waited,
// and how long ago it ended. The view works them out again each second while it shows.
export function timesOf(job: ListedJob, now: number): { elapsed: string; ago: string } {
  const elapsed = job.state === 'queued' ? between(job.queuedAt, now) : between(job.startedAt, job.state === 'running' ? now : job.endedAt);
  return { elapsed, ago: job.endedAt === null ? '' : relativeAge(job.endedAt, now) ?? '' };
}

function jobRow(job: ListedJob, now: number): QueuesRow {
  const mark = jobState(job);
  const said = job.state === 'queued' ? (job.waits === null ? null : `waits: ${job.waits}`) : job.ended;
  return {
    key: `job:${job.id}`, mark, place: placeOf(job), command: shownCommand(job.command),
    failure: mark === 'failed' ? shortEnding(job.ended ?? '') : '',
    ...timesOf(job, now),
    pane: job.panes.map((pane) => paneLabel(paneFromId(pane).index)).join(', '),
    detail: [job.command, `${job.id} in ${job.folder}`, said ?? ''].filter(Boolean),
    target: { kind: 'job', job },
  };
}

// Each with only its own reason under it, as `pane queue` prints it: the held line says the rest. What
// it starts is the row's own text, cut already by the queue.
function startRow(entry: QueueStanding['entries'][number]): QueuesRow {
  return {
    key: entry.id, mark: 'waiting', place: entry.project, command: cut(entry.about, COMMAND_SHOWN),
    failure: '', elapsed: '', ago: '', pane: entry.id,
    detail: [[`${entry.place} in line`, entry.waits ?? ''].filter(Boolean).join(' · ')],
    target: { kind: 'start', id: entry.id },
  };
}

const groups = (all: QueuesGroup[]): QueuesGroup[] => all.filter((group) => group.rows.length > 0);

// The screen at `now`: the held line, the starts waiting in the order they start, then the jobs
// running, waiting in their order, and the newest DONE_SHOWN finished. `job list`'s order already.
export function queuesScreen(standing: QueueStanding, jobs: readonly ListedJob[], now: number): QueuesScreen {
  const rows = (state: ListedJob['state']) => jobs.filter((job) => job.state === state).map((job) => jobRow(job, now));
  return {
    held: standing.entries.length === 0 ? null : standing.held,
    starts: groups([{ heading: 'Waiting', rows: standing.entries.map(startRow) }]),
    jobs: groups([
      { heading: 'Running', rows: rows('running') },
      { heading: 'Waiting', rows: rows('queued') },
      { heading: 'Finished', rows: rows('done').slice(0, DONE_SHOWN) },
    ]),
  };
}

// Every row the arrows walk, top to bottom.
export const screenRows = (screen: QueuesScreen): QueuesRow[] => [...screen.starts, ...screen.jobs].flatMap((group) => group.rows);

// What the withdraw key takes on the selected row: the start to unqueue, the job to cancel, or why not.
export function withdrawOf(row: QueuesRow | undefined): QueuesTarget | { refused: string } {
  if (row === undefined) return { refused: 'Nothing is selected to withdraw.' };
  if (row.target.kind === 'job' && row.target.job.state === 'done') return { refused: `${row.target.job.id} has finished; only a queued or running job is cancelled.` };
  return row.target;
}
