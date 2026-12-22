import { duration, relativeAge, timeOf } from '../../shared/app/age';
import { baseName } from '../../shared/app/base-name';
import { shortEnding } from '../../shared/jobs/job-result';
import type { ListedJob } from '../../shared/jobs/listed-job';
import { paneFromId, paneLabel } from '../../shared/panes/terminals';
import type { QueueStanding } from '../../shared/workers/worker-roster';
import { jobState, type JobState } from '../chat/chat-job';

// The manager's queues screen (docs/manager): every project's queued pane starts, then the machine's
// jobs, each in groups by where they stand. What it lists is what `pane queue` and `job list` read; the
// rows' two lines, groups and order, and what Enter and the withdraw key take on one, are decided here.
// The view (queues-view.ts) draws.

// How many finished jobs the screen lists, the newest: `job list` keeps more (DONE_KEPT).
export const DONE_SHOWN = 5;

// How much of a command a row shows before an ellipsis; the selected row has it whole under it.
export const COMMAND_SHOWN = 72;

// What a row is: a queued start, withdrawn through pane.unqueue as you, or a job,
// whose log Enter opens and which the withdraw key cancels through job.cancel while not done.
export type QueuesTarget =
  | { kind: 'start'; id: string }
  | { kind: 'job'; job: ListedJob };

// A row is two lines, as the feedback section's are. The first: the job card's mark, then the command
// (`isCommand`, drawn monospace) or what a start starts, and how a failed job failed. The second, muted:
// where it runs, its times and its panes, or what a start waits on. `detail` is what the selected row
// shows under them.
export type QueuesRow = {
  key: string; mark: JobState; title: string; isCommand: boolean; failure: string;
  meta: string; detail: string[]; target: QueuesTarget;
};

// `count` is how many the group holds, more than its rows for Finished, which lists only the newest.
export type QueuesGroup = { heading: string; count: number; rows: QueuesRow[] };

// A group with no rows is left out: an empty section is the view's one quiet line.
export type QueuesScreen = { starts: QueuesGroup[]; jobs: QueuesGroup[] };

const cut = (text: string, limit: number): string => (text.length > limit ? `${text.slice(0, limit - 1)}…` : text);

// A job's project and worktree by name, `api · fix-the-bug`, whole: the project alone when it ran in
// the project's own checkout. The project is the page of the pane that asked, the worktree where the
// job ran, so they pair only when the worktree is the project's own (`<project>.worktrees/`,
// `<project>/.claude/worktrees/`). A folder inside the project reads as its path there, `notes/scripts`;
// any other, another repository, by its own name alone.
export function placeOf(job: Pick<ListedJob, 'project' | 'worktree'>): string {
  const [projectPath, worktree] = [job.project, job.worktree].map((path) => path.replaceAll('\\', '/'));
  const project = baseName(projectPath);
  if (worktree === projectPath) return project;
  if (worktree.startsWith(`${projectPath}.worktrees/`) || worktree.startsWith(`${projectPath}/.claude/worktrees/`)) return `${project} · ${baseName(worktree)}`;
  if (worktree.startsWith(`${projectPath}/`)) return `${project}/${worktree.slice(projectPath.length + 1)}`;
  return baseName(worktree);
}

// The command without the `cd <folder> &&` an agent puts before it, the folder being on the row's
// second line, cut to COMMAND_SHOWN.
export function shownCommand(command: string): string {
  return cut(command.replace(/^(?:cd\s+(?:"[^"]*"|'[^']*'|\S+)\s*&&\s*)+/, ''), COMMAND_SHOWN);
}

const between = (from: string | null, to: string | number | null): string => {
  const start = from === null ? undefined : timeOf(from);
  const end = typeof to === 'number' ? to : to === null ? undefined : timeOf(to);
  return start === undefined || end === undefined ? '' : duration(end - start);
};

// A job's second line at `now`: where it runs, `cancelled` when it was, what a finished job ran, a
// running one has run or a queued one has waited, how long ago it ended, and its panes. The view works
// it out again each second while it shows.
export function jobMeta(job: ListedJob, now: number): string {
  const elapsed = job.state === 'queued' ? between(job.queuedAt, now) : between(job.startedAt, job.state === 'running' ? now : job.endedAt);
  const ago = job.endedAt === null ? '' : relativeAge(job.endedAt, now) ?? '';
  const cancelled = jobState(job) === 'cancelled' ? 'cancelled' : '';
  const panes = job.panes.map((pane) => paneLabel(paneFromId(pane).index)).join(', ');
  return [placeOf(job), cancelled, elapsed, ago, panes].filter(Boolean).join(' · ');
}

// What a waiting job waits on, as both the queues section and the status line's queue row say it.
export const jobWaits = (job: Pick<ListedJob, 'waits'>): string | null => (job.waits === null ? null : `waits: ${job.waits}`);

function jobRow(job: ListedJob, now: number): QueuesRow {
  const mark = jobState(job);
  const said = job.state === 'queued' ? jobWaits(job) : job.ended;
  return {
    key: `job:${job.id}`, mark, title: shownCommand(job.command), isCommand: true,
    failure: mark === 'failed' ? shortEnding(job.ended ?? '') : '',
    meta: jobMeta(job, now),
    detail: [job.command, `${job.id} in ${job.folder}`, said ?? ''].filter(Boolean),
    target: { kind: 'job', job },
  };
}

// A start: what it starts, then its project and what it waits on, its own reason or what holds every
// entry. Its queue id is the withdraw key's business, not the reader's.
function startRow(entry: QueueStanding['entries'][number], held: string | null): QueuesRow {
  return {
    key: entry.id, mark: 'waiting', title: entry.title, isCommand: false, failure: '',
    meta: [entry.project, entry.waits ?? held ?? ''].filter(Boolean).join(' · '),
    detail: [`${entry.place} in line: ${entry.about}`],
    target: { kind: 'start', id: entry.id },
  };
}

const groups = (all: (Omit<QueuesGroup, 'count'> & { count?: number })[]): QueuesGroup[] =>
  all.filter((group) => group.rows.length > 0).map(({ heading, rows, count }) => ({ heading, rows, count: count ?? rows.length }));

// The screen at `now`: the starts waiting in the order they start, then the jobs running, waiting in
// their order, and the newest DONE_SHOWN finished. `job list`'s order already.
export function queuesScreen(standing: QueueStanding, jobs: readonly ListedJob[], now: number): QueuesScreen {
  const rows = (state: ListedJob['state']) => jobs.filter((job) => job.state === state).map((job) => jobRow(job, now));
  const finished = rows('done');
  return {
    starts: groups([{ heading: 'Waiting', rows: standing.entries.map((entry) => startRow(entry, standing.held)) }]),
    jobs: groups([
      { heading: 'Running', rows: rows('running') },
      { heading: 'Waiting', rows: rows('queued') },
      { heading: 'Finished', rows: finished.slice(0, DONE_SHOWN), count: finished.length },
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
