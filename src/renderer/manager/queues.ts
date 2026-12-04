import { duration, relativeAge, timeOf } from '../../shared/app/age';
import { baseName } from '../../shared/app/base-name';
import { shortEnding } from '../../shared/jobs/job-result';
import type { ListedJob } from '../../shared/jobs/listed-job';
import { paneFromId, paneLabel } from '../../shared/panes/terminals';
import { WORKTREES_SUFFIX } from '../../shared/ship/git-worktrees';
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
  failure: string | null; elapsed: string; ago: string; pane: string;
  detail: string[]; target: QueuesTarget;
};

export type QueuesGroup = { heading: string; rows: QueuesRow[] };

// A group with no rows is left out: an empty section is the view's one quiet line.
export type QueuesScreen = { held: string | null; starts: QueuesGroup[]; jobs: QueuesGroup[] };

const cut = (text: string, limit: number): string => (text.length > limit ? `${text.slice(0, limit - 1)}…` : text);

// A job's folder as its project and worktree, `api · fix-the-bug`, read from where worktreesRoot puts
// a worktree; a folder in none is its own name.
export function placeOf(folder: string): string {
  const segments = folder.split(/[\\/]/).filter(Boolean);
  const at = segments.findIndex((segment) => segment.endsWith(WORKTREES_SUFFIX));
  if (at === -1 || at === segments.length - 1) return baseName(folder);
  return `${segments[at].slice(0, -WORKTREES_SUFFIX.length)} · ${cut(segments[at + 1], WORKTREE_SHOWN)}`;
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

// What a finished job ran, a running one has run and a queued one has waited, at `now`.
function elapsedOf(job: ListedJob, now: number): string {
  if (job.state === 'queued') return between(job.queuedAt, now);
  return between(job.startedAt, job.state === 'running' ? now : job.endedAt);
}

function jobRow(job: ListedJob, now: number): QueuesRow {
  const mark = jobState(job);
  const said = job.state === 'queued' ? (job.waits === null ? null : `waits: ${job.waits}`) : job.ended;
  return {
    key: `job:${job.id}`, mark, place: placeOf(job.folder), command: shownCommand(job.command),
    failure: mark === 'failed' ? shortEnding(job.ended ?? '') : null,
    elapsed: elapsedOf(job, now),
    ago: job.endedAt === null ? '' : relativeAge(job.endedAt, now) ?? '',
    pane: job.panes.map((pane) => paneLabel(paneFromId(pane).index)).join(', '),
    detail: [job.command, `${job.id} in ${job.folder}`, said ?? ''].filter(Boolean),
    target: { kind: 'job', job },
  };
}

// Each with only its own reason under it, as `pane queue` prints it: the held line says the rest.
function startRow(entry: QueueStanding['entries'][number]): QueuesRow {
  return {
    key: entry.id, mark: 'waiting', place: entry.project, command: cut(entry.about, COMMAND_SHOWN),
    failure: null, elapsed: '', ago: '', pane: entry.id,
    detail: [entry.about, [`${entry.place} in line`, entry.waits ?? ''].filter(Boolean).join(' · ')],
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
