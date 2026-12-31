import { relativeAge } from '../../shared/app/age';
import { FAILED_JOB_MS, endedText, failedEnding, registeredLead } from '../../shared/jobs/job-result';
import type { ListedJob } from '../../shared/jobs/listed-job';
import type { JobSettings } from '../../shared/settings/job-settings';
import { ordinal } from '../workers/pane-pool';
import { gigabytes } from '../../shared/processes/scope-memory';

// What the job queue decides, with nothing read or run here (docs/jobs): which job a registration is,
// which queued job starts next and why each other waits, and what `job list` says. A finished job's
// notice is shared/jobs/job-result.ts's, which the Claude screen reads back. The queue itself, its
// file and its runs are actions/job/job-queue.ts's.

// The session a job's result is typed into: the pane it was registered from, as that pane's shell named
// itself (DASHBOARD_PANE) and the project it is a pane of, which maps a pane a restart moved to its id
// in this run (livePane). `gone` once that pane stopped being the agent that asked: the result goes to
// the project's main instead. `waits` while a `job run --wait` from that pane holds its reply open for
// the result (job-queue.ts), which is then printed there and never typed in: a workflow subagent waits so,
// and its session is the worker's, which a result it never asked for would wake. Dropped when jobs.json
// is read (job-store.ts): after a restart the waiting command is gone, and the result is typed in as for any asker.
export type JobAsker = { pane: string; paneProject: string; gone: boolean; waits?: boolean };

// `worktree` is the repository top of `folder`, which one job at a time holds. `environment` is the
// asking call's whole environment, the node, pnpm and PATH it ran with. `unit` is the job's systemd
// scope once it runs in one, and `exitCode` null for a run that ended with no code to give (the pane
// host went with it).
export type Job = {
  id: string;
  command: string;
  folder: string;
  worktree: string;
  environment: Record<string, string>;
  askers: JobAsker[];
  // The session of the agent of the runner's that asked, whose sandbox the job runs in (job-sandbox.ts).
  session?: string;
  queuedAt: string;
  log: string;
  state: 'queued' | 'running' | 'done';
  startedAt?: string;
  endedAt?: string;
  unit?: string | null;
  exitCode?: number | null;
  // Who cancelled it, a pane id or CANCELLED_BY_YOU, when it was.
  cancelledBy?: string;
  // Why it never started, when it did not.
  failure?: string;
  // The run-time ceiling it was stopped at, in minutes, when it was.
  ceilingMinutes?: number;
};

// The job already queued or running for this command in this folder, which a second registration
// joins rather than running it twice: a worker that asks again, or two panes in one folder. Another
// folder of the worktree (a monorepo's package) is another run, and so is one in an agent's sandbox.
export function sameJob(jobs: readonly Job[], wanted: Pick<Job, 'command' | 'folder' | 'session'>): Job | undefined {
  return jobs.find((job) => job.state !== 'done' && job.session === wanted.session && job.folder === wanted.folder && job.command === wanted.command);
}

// A heavy run going on the machine outside the queue: a terminal of your own, a pre-commit hook's tsc.
export type OutsideRun = { pid: number; command: string };

// What the gate reads of the machine at one look. `availableGigabytes` is null where it cannot be read.
export type MachineReading = { cores: number; load: number; availableGigabytes: number | null; outside: readonly OutsideRun[] };

// Why no further job may start on the machine now, or null. A heavy run outside the queue takes a slot
// as a job does. The load and memory hold only once something runs: with nothing running, what holds
// the machine is no run of the queue's, and a queue held by it could wait for good (jobs-decision-2).
export function machineHold(running: readonly Job[], machine: MachineReading, settings: JobSettings): string | null {
  const taken = [...running.map((job) => job.id), ...machine.outside.map((run) => `pid ${run.pid} outside the queue (${run.command})`)];
  if (taken.length >= settings.slots) return `all ${settings.slots} slot${settings.slots === 1 ? '' : 's'} taken: ${taken.join(', ')}`;
  if (taken.length === 0) return null;
  const limit = settings.loadPerCore * machine.cores;
  if (machine.load >= limit) return `the load is ${machine.load.toFixed(1)}, at or over ${Number(limit.toFixed(1))} for ${machine.cores} cores`;
  const available = machine.availableGigabytes;
  if (available !== null && available < settings.memoryGigabytes) return `${gigabytes(available)} of memory available, under ${gigabytes(settings.memoryGigabytes)}`;
  return null;
}

// Why one queued job waits behind another in its worktree, or null when none runs there.
function worktreeHold(job: Job, running: readonly Job[]): string | null {
  const before = running.find((each) => each.worktree === job.worktree);
  return before === undefined ? null : `${before.id} runs in this worktree`;
}

// Whether a queued job's worktree is free, so that only the machine can hold it: a scan of /proc is the
// dear part of a look.
export function needsMachine(jobs: readonly Job[]): boolean {
  const running = jobs.filter((job) => job.state === 'running');
  return jobs.some((job) => job.state === 'queued' && worktreeHold(job, running) === null);
}

// The queued job to start now, in the order they came, or null. Each other queued job with why it
// waits, for `job list`: its worktree first, then the machine. `machine` is null when needsMachine
// said no, and then nothing starts.
export function nextJob(jobs: readonly Job[], machine: MachineReading | null, settings: JobSettings): { start: Job | null; waits: Map<string, string> } {
  const running = jobs.filter((job) => job.state === 'running');
  const held = machine === null ? 'the machine is not read yet' : machineHold(running, machine, settings);
  const waits = new Map<string, string>();
  let start: Job | null = null;
  for (const job of jobs.filter((each) => each.state === 'queued')) {
    const why = worktreeHold(job, running) ?? (start === null ? held : 'behind the job starting now');
    if (why === null) start = job;
    else waits.set(job.id, why);
  }
  return { start, waits };
}

// The job's line in `job list`: its id, where it stands, the pane and folder it is for, its command,
// and for a queued one why it waits.
function jobLine(job: Job, place: number, why: string | undefined, now: number): string {
  const since = (time: string | undefined) => (time === undefined ? '' : ` ${relativeAge(time, now) ?? ''}`);
  const panes = job.askers.map((asker) => asker.pane).join(',');
  const where = `pane ${panes} in ${job.folder}: ${job.command}`;
  if (job.state === 'running') return `${job.id} running, started${since(job.startedAt)}, ${where}`;
  if (job.state === 'queued') return `${job.id} queued ${ordinal(place)}, ${where}${why === undefined ? '' : ` (waits: ${why})`}`;
  return `${job.id} ${endedText(job)},${since(job.endedAt)}, ${where}, log ${job.log}`;
}

// Running, then queued in the order they start, then the latest done, newest first: `job list`'s
// order and the queues screen's.
function inListOrder(jobs: readonly Job[]): { running: Job[]; queued: Job[]; done: Job[] } {
  return {
    running: jobs.filter((job) => job.state === 'running'),
    queued: jobs.filter((job) => job.state === 'queued'),
    done: jobs.filter((job) => job.state === 'done').reverse(),
  };
}

// `job list`.
export function listText(jobs: readonly Job[], waits: ReadonlyMap<string, string>, now: number): string {
  const { running, queued, done } = inListOrder(jobs);
  if (jobs.length === 0) return 'no jobs';
  return [
    ...running.map((job) => jobLine(job, 0, undefined, now)),
    ...queued.map((job, index) => jobLine(job, index + 1, waits.get(job.id), now)),
    ...done.map((job) => jobLine(job, 0, undefined, now)),
  ].join('\n');
}

// What `job list` reads, for the manager's queues screen, in its order: each queued job's place and why
// it waits, and how a done one ended, in `job list`'s words.
export function listedJobs(jobs: readonly Job[], waits: ReadonlyMap<string, string>, worktreeRoots: (projectPath: string) => string[]): ListedJob[] {
  const { running, queued, done } = inListOrder(jobs);
  // projects.yaml is read once per project, not once per job.
  const roots = new Map<string, string[]>();
  const rootsOf = (projectPath: string): string[] => roots.get(projectPath) ?? roots.set(projectPath, worktreeRoots(projectPath)).get(projectPath)!;
  const listed = (job: Job, place: string | null): ListedJob => ({
    id: job.id, state: job.state, command: job.command, folder: job.folder, worktree: job.worktree, project: job.askers[0].paneProject, worktreeRoots: rootsOf(job.askers[0].paneProject), panes: job.askers.map((asker) => asker.pane),
    queuedAt: job.queuedAt, startedAt: job.startedAt ?? null, endedAt: job.endedAt ?? null, log: job.log, place,
    waits: waits.get(job.id) ?? null, ended: job.state === 'done' ? endedText(job) : null,
  });
  return [...running.map((job) => listed(job, null)), ...queued.map((job, at) => listed(job, ordinal(at + 1))), ...done.map((job) => listed(job, null))];
}

// How many finished jobs the queue keeps for `job list` besides recent failures (trimmed), the oldest
// dropped first. Their logs stay.
export const DONE_KEPT = 20;

// The jobs with only the newest DONE_KEPT finished ones, and any that failed within FAILED_JOB_MS of
// `now` besides: the manager's Needs you lists those for that long, and twenty jobs passing on a busy
// machine would otherwise take the row away within minutes.
export function trimmed(jobs: readonly Job[], now: number): Job[] {
  const recentFailure = (job: Job) => failedEnding(endedText(job)) && now - Date.parse(job.endedAt ?? '') < FAILED_JOB_MS;
  const done = jobs.filter((job) => job.state === 'done' && !recentFailure(job));
  const dropped = new Set(done.slice(0, Math.max(0, done.length - DONE_KEPT)));
  return jobs.filter((job) => !dropped.has(job));
}

// What the job's registration answers: the job and its place, said so the agent ends its turn.
export function registeredText(job: Job, place: number, why: string | undefined, joined: boolean): string {
  const standing = job.state === 'running' ? 'running now' : `queued ${ordinal(place)}${why === undefined ? '' : `, waiting: ${why}`}`;
  return `${registeredLead(job.id, joined)}${standing}. End your turn now: its exit code, last lines`
    + ' and log are typed into this session when it ends. Do not wait, poll or sleep for it.';
}
