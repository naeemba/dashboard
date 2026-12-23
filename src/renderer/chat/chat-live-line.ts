import { duration } from '../../shared/app/age';
import { registeredBy } from '../../shared/chat/chat-job-results';
import type { ChatEntry } from '../../shared/chat/chat-transcript';
import type { ChatTask, ChatTasks } from '../../shared/chat/chat-tasks';
import { shortCommand } from '../../shared/chat/short-command';
import type { ListedJob } from '../../shared/jobs/listed-job';
import { registeredCard } from './chat-job';
import { taskPanel } from './chat-task-panel';

// The summary view's live line (chat-decision-23): while anything of the agent's is still going, one
// line at the log's end says what, so a screen that ended its turn on "I'll pick up when the job
// finishes" reads as waiting, not idle. A job the screen registered comes first, since it outlasts
// the turn that registered it; then a task as the strip over the box names it; then the turn itself.

export type LiveTarget = { kind: 'job'; id: string; log: string } | { kind: 'task'; task: ChatTask } | { kind: 'turn' };

// `more` counts what else is going besides the one the line names.
export type LiveLine = { text: string; more: number; target: LiveTarget };

export type LiveState = {
  entries: readonly ChatEntry[];
  // The queue as the window last read it, which the job cards draw from (chat-job-view.ts).
  jobs: readonly ListedJob[];
  // The tasks the strip over the box lists.
  tasks: ChatTasks;
  // When the turn under way started, null with none.
  turnStarted: number | null;
  now: number;
};

// The ids of the jobs the calls in `entries` registered, kept per entries list: a streamed token leaves
// the list as it was, so each call's output is read once per new list, not on every paint.
const registered = new WeakMap<readonly ChatEntry[], ReadonlySet<string>>();
function registeredIds(entries: readonly ChatEntry[]): ReadonlySet<string> {
  let ids = registered.get(entries);
  if (!ids) {
    ids = new Set(entries.flatMap((entry) => (entry.kind === 'tool' && entry.job === undefined ? registeredBy(entry) ?? [] : [])));
    registered.set(entries, ids);
  }
  return ids;
}

// The jobs a call on this screen registered that the queue still has waiting or running: a card whose
// result was typed in has ended.
function waitedJobs(entries: readonly ChatEntry[], jobs: readonly ListedJob[]): ListedJob[] {
  const unfinished = jobs.filter((job) => job.state !== 'done');
  if (unfinished.length === 0) return [];
  const ids = registeredIds(entries);
  return unfinished.filter((job) => ids.has(job.id));
}

// The job as its card stands (registeredCard), with how long it has waited or run.
function jobText(job: ListedJob, now: number): string {
  const since = Date.parse(job.startedAt ?? job.queuedAt);
  return `job ${job.id}: ${shortCommand(job.command)} · ${registeredCard(job.id, [job]).standing} ${duration(now - since)}`;
}

export function liveLine(state: LiveState): LiveLine | null {
  const jobs = waitedJobs(state.entries, state.jobs);
  const going = jobs.length + state.tasks.length + (state.turnStarted === null ? 0 : 1);
  const more = going - 1;
  const job = jobs.at(0);
  if (job) return { text: jobText(job, state.now), more, target: { kind: 'job', id: job.id, log: job.log } };
  const row = taskPanel(state.tasks, [], state.now, true).rows.at(0);
  const task = state.tasks.find((each) => each.id === row?.id);
  if (row && task) return { text: [row.name, row.detail, row.elapsed].filter(Boolean).join(' · '), more, target: { kind: 'task', task } };
  if (state.turnStarted !== null) return { text: `working ${duration(state.now - state.turnStarted)}`, more, target: { kind: 'turn' } };
  return null;
}
