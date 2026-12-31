import type { Refused } from '../../../shared/app/bridge';
import { failureText } from '../../../shared/errors/failure';
import type { JobSettings } from '../../../shared/settings/job-settings';
import { jobLog } from '../../jobs/job-command';
import { missingFolder, startsForever, withoutHeap } from '../../workflow/heavy-runs';
import type { SavedJobs } from '../../jobs/job-store';
import { LONGEST_BASH_MS, NO_COMMAND } from '../../jobs/job-cli';
import { isRecord, textValues } from '../../../shared/app/is-record';
import type { ListedJob } from '../../../shared/jobs/listed-job';
import { listedJobs, listText, needsMachine, nextJob, registeredText, sameJob, trimmed, type Job, type JobAsker, type MachineReading } from '../../jobs/jobs';
import { appFailed, CANCELLED_BY_YOU, endedText, ran, resultText } from '../../../shared/jobs/job-result';
import type { FrictionDraft } from '../../../shared/friction/friction-entry';
import { whileOn } from '../../../shared/features/features';
import { action, bind, isRefused, type BoundAction } from '../action';
import { isFilledText } from '../input';

// The machine-wide job queue (docs/jobs): every whole suite, build, typecheck or lint an agent of the
// app's would run is registered here instead (`dashboard job run`, the job_run tool), run by the app a
// few at a time, and its result typed into the session that asked. job.run registers, job.list lists,
// job.cancel withdraws or stops one; the drain starts what the gate allows, on every change and on a
// timer, and never gives up on a job.

export type JobQueuePorts = {
  // Also what tells the manager's queues screen the jobs changed.
  save(saved: SavedJobs): void;
  // Tells the screen what save does when only why a job waits changed: the load, the memory, an
  // outside run, none of which saves.
  changed(): void;
  // settings.jobs, read at each look.
  settings(): JobSettings;
  // The machine now (job-gate.ts's readMachine), `jobPids` being the running jobs' own shells.
  machine(jobPids: ReadonlySet<number>): Promise<MachineReading>;
  // The repository top of the folder, which one job at a time holds; the folder itself outside one.
  worktreeOf(folder: string): string;
  // Every folder the project's worktrees may be in (projectWorktreeRoots), for listed.
  worktreeRoots(projectPath: string): string[];
  // Whether a folder is there, for a `cd` the job would start with.
  exists(path: string): boolean;
  // Where the jobs' logs go.
  logFolder: string;
  // The run itself, in the pane host: answers the job's systemd scope, or null for none, and calls
  // `ended` when its shell exits. Rejects when it could not be started.
  spawn(job: Job): Promise<string | null>;
  // The job's shell's pid while it runs, null before the host says it.
  pidOf(id: string): number | null;
  // Its shell and scope ended.
  kill(job: Job): void;
  // The end of a job's log, RESULT_LINES at most,
  // and, for a run that did not pass, what it says failed (main/jobs/job-failures.ts): one read.
  output(log: string, passed: boolean): { lines: string[]; failed: string[] };
  // The asker's pane as this run numbers it, or null when it is not open (livePane).
  askerPane(asker: JobAsker): string | null;
  // Whether an agent still runs in the pane, to be typed into: a Claude screen, Claude Code in its
  // terminal, or the project's main.
  agentIn(pane: string): boolean;
  // The text as the pane's next prompt: main's queue, a screen's prompt, or typed into the terminal. Why
  // it was not given, for a pane whose session is being replaced, else null.
  prompt(pane: string, text: string): string | null;
  // A notice to the main of the project at that path, given when its page opens if it is closed.
  tellMain(projectPath: string, text: string): void;
  now(): number;
  // An entry in the friction log (docs/friction): a registration refused, a job that never ran to its end.
  friction(draft: FrictionDraft): void;
  // Runs `run` once after `ms`, a real timer unless a test moves its own clock.
  after(ms: number, run: () => void): void;
};

// `ready` is false until the pane host has said which running jobs it kept: nothing starts before.
// `waits` is why each queued job waited at the last drain, by job id. `waiters` holds, by job id, each
// `job run --wait` still waiting on it: the asker it waits as, and its reply.
type Waiter = { asker: JobAsker; reply: (text: string) => void };
type JobQueueState = { next: number; jobs: Job[]; ready: boolean; waits: ReadonlyMap<string, string>; draining: Promise<void>; waiters: Map<string, Waiter[]> };
type Ports = JobQueuePorts & { state: JobQueueState };

const save = (ports: Ports) => {
  ports.state.jobs = trimmed(ports.state.jobs, ports.now());
  ports.save({ next: ports.state.next, jobs: ports.state.jobs });
};
const isoNow = (ports: Ports) => new Date(ports.now()).toISOString();

// Every job the gate allows started, one step each, so the second sees the first running. Then the
// screen is told when why a job waits changed, as the pane queue's drain does (reasonsKey).
async function drainOnce(ports: Ports): Promise<void> {
  if (!ports.state.ready) return;
  const pids = ports.state.jobs.filter((job) => job.state === 'running').map((job) => ports.pidOf(job.id)).filter((pid) => pid !== null);
  const machine = needsMachine(ports.state.jobs) ? await ports.machine(new Set(pids)) : null;
  const step = () => nextJob(ports.state.jobs, machine, ports.settings());
  let next = step();
  for (; next.start !== null; next = step()) begin(ports, next.start);
  const before = ports.state.waits;
  ports.state.waits = next.waits;
  if (JSON.stringify([...next.waits]) !== JSON.stringify([...before])) ports.changed();
}

// One look at a time: looks side by side would each read their share of /proc in the same turn and hold
// the app again, and one could count a job another just started as a run outside the queue.
function drain(ports: Ports): Promise<void> {
  const next = () => drainOnce(ports);
  ports.state.draining = ports.state.draining.then(next, next);
  return ports.state.draining;
}

function begin(ports: Ports, job: Job): void {
  job.state = 'running';
  job.startedAt = isoNow(ports);
  save(ports);
  watchCeiling(ports, job);
  ports.spawn(job).then((unit) => {
    job.unit = unit;
    save(ports);
  }, (error: unknown) => end(ports, job.id, null, failureText(error)));
}

// The run-time ceiling (settings jobs.ceilingMinutes), from the job's start, so one a restart kept
// keeps its own: past it the job is stopped, scope and all, and told as stopped at the ceiling.
function watchCeiling(ports: Ports, job: Job): void {
  const minutes = ports.settings().ceilingMinutes;
  const left = Date.parse(job.startedAt ?? '') + minutes * 60_000 - ports.now();
  ports.after(Math.max(0, left), () => {
    if (job.state !== 'running') return;
    job.ceilingMinutes = minutes;
    save(ports);
    ports.kill(job);
  });
}

// What a done job's log says: its last lines and what failed, read only for a run.
const outputOf = (ports: Ports, job: Job) => (ran(job) ? ports.output(job.log, job.exitCode === 0) : { lines: [], failed: [] });

// The job's result to each pane that asked, but the one that cancelled it: typed in while its agent is
// still the one that asked and takes it, else told to its project's main, once per project. A pane waiting on it
// with `job run --wait` takes it there instead, and its asker stops waiting. One whose wait the cap cut
// keeps `waits`, so its next `job run --wait` answers with this result (endedUnanswered).
function deliver(ports: Ports, job: Job): void {
  const { lines, failed } = outputOf(ports, job);
  const text = resultText(job, lines, null, failed);
  const mains = new Map<string, string>();
  for (const asker of job.askers) {
    if (asker.waits === true) continue;
    const pane = asker.gone ? null : ports.askerPane(asker);
    if (pane !== null && pane === job.cancelledBy) continue;
    if (pane !== null && ports.agentIn(pane) && ports.prompt(pane, text) === null) continue;
    if (!mains.has(asker.paneProject)) mains.set(asker.paneProject, resultText(job, lines, asker.pane, failed));
  }
  for (const [projectPath, text] of mains) ports.tellMain(projectPath, text);
  for (const { asker, reply } of ports.state.waiters.get(job.id) ?? []) {
    reply(text);
    delete asker.waits;
  }
  ports.state.waiters.delete(job.id);
}

// How long after its end a job's result still answers a cut wait: the gap is one subagent turn, the
// cap's answer to the same line again. Past it the code may have changed, so the line runs anew.
const UNANSWERED_FOR_MS = 5 * 60_000;

// The latest done job of this command in this folder, ended within UNANSWERED_FOR_MS, whose result the
// asker's pane waited on and never took: it ended between the cap's answer and the same line run
// again, which answers with it rather than running the job twice.
function endedUnanswered(ports: Ports, wanted: Pick<Job, 'command' | 'folder' | 'session'>, asker: JobAsker): { job: Job; asker: JobAsker } | undefined {
  const since = ports.now() - UNANSWERED_FOR_MS;
  for (const job of [...ports.state.jobs].reverse()) {
    if (job.state !== 'done' || job.session !== wanted.session || job.command !== wanted.command || job.folder !== wanted.folder) continue;
    if (Date.parse(job.endedAt ?? '') < since) continue;
    const waited = job.askers.find((each) => each.waits === true && each.pane === asker.pane && each.paneProject === asker.paneProject);
    if (waited !== undefined) return { job, asker: waited };
  }
  return undefined;
}

// The job over: its run exited with `exitCode`, null for none, or never started (`failure`).
function end(ports: Ports, id: string, exitCode: number | null, failure?: string): void {
  const job = ports.state.jobs.find((each) => each.id === id);
  if (job === undefined || job.state === 'done') return;
  finish(ports, job, { exitCode, ...(failure !== undefined && { failure }) });
}

// Done, told, saved, and the next one started.
// Its environment goes: only a run reads it, and the file keeps the latest done jobs.
function finish(ports: Ports, job: Job, how: Pick<Job, 'exitCode' | 'failure'>): void {
  Object.assign(job, how, { state: 'done', endedAt: isoNow(ports), environment: {} });
  if (appFailed(job)) {
    const [asker] = job.askers;
    ports.friction({
      kind: 'job-failed', text: endedText(job), command: job.command, folder: job.folder,
      ...(asker === undefined ? {} : { pane: asker.pane, project: asker.paneProject }),
    });
  }
  // Told before it is saved as done: ended in between, the app finds it running and tells it, where the
  // other way round nobody ever would.
  deliver(ports, job);
  save(ports);
  void drain(ports);
}

// A registration the queue refused, in the friction log under the pane that asked.
function recordRefusal(ports: Ports, raw: Record<string, unknown>, refused: string): void {
  const text = (value: unknown) => (typeof value === 'string' ? value : undefined);
  ports.friction({
    kind: 'job-refused', text: refused,
    command: text(raw.command), folder: text(raw.folder), pane: text(raw.pane), project: text(raw.paneProject),
  });
}

// A server or a watcher would hold a slot every other pane's checks wait on, for good.
const NEVER_ENDS = 'job run takes a run that ends: a dev server, a watcher or `docker compose up` without -d never does,'
  + ' and would hold a machine-wide slot for good. Run it in the background of your own call, and stop it before you report.';

type RunInput = { command: string; folder: string; environment: Record<string, string>; asker: JobAsker; session?: string };

function runInput(raw: Record<string, unknown>): RunInput | Refused {
  const { folder, environment, pane, paneProject } = raw;
  const command = isFilledText(raw.command) ? withoutHeap(raw.command) : '';
  if (command === '') return { refused: NO_COMMAND };
  if (!isFilledText(folder) || !isFilledText(pane) || !isFilledText(paneProject)) return { refused: 'job run runs only in a pane the app opened' };
  if (!isRecord(environment) || (raw.session !== undefined && !isFilledText(raw.session))) return { refused: 'the job was not one the app could read' };
  // No onlyChecks here: auto mode judged the call of any command that is no known check (jobs-decision-16).
  if (startsForever(command)) return { refused: NEVER_ENDS };
  return { command, folder, environment: textValues(environment), asker: { pane, paneProject, gone: false, ...(raw.wait === true && { waits: true }) }, ...(raw.session !== undefined && { session: raw.session }) };
}

// Under the Bash tool's longest timeout, ten minutes, so the waiting command answers before it is killed.
const WAIT_CAP_MS = LONGEST_BASH_MS - 60_000;

// What a `job run --wait` prints when the job outlasts WAIT_CAP_MS.
const stillGoing = (job: Job) => `job ${job.id} \`${job.command}\` is still ${job.state} after ${WAIT_CAP_MS / 60_000} minutes.`
  + ` Run the same job run --wait line again, with the Bash timeout at ${LONGEST_BASH_MS}: it joins ${job.id} and waits on. Its log: ${job.log}`;

// The job's result once it ends, or stillGoing at the cap, whichever comes first.
function waitFor(ports: Ports, job: Job, asker: JobAsker): Promise<{ output: string }> {
  return new Promise((resolve) => {
    // A second call, the cap after the end or the end after the cap, does nothing: a promise settles once.
    const waiter = { asker, reply: (text: string) => resolve({ output: text }) };
    ports.state.waiters.set(job.id, [...ports.state.waiters.get(job.id) ?? [], waiter]);
    ports.after(WAIT_CAP_MS, () => {
      ports.state.waiters.set(job.id, (ports.state.waiters.get(job.id) ?? []).filter((each) => each !== waiter));
      waiter.reply(stillGoing(job));
    });
  });
}

// A registration answers at once: the job it is, new or joined, and where it stands. With `wait` it
// answers once the job ends, with its result (waitFor).
const jobRun = action<Ports, RunInput, { output: string }>('job.run', {
  words: [],
  input: runInput,
  async run(ports, { command, folder, environment, asker, session }) {
    const wait = asker.waits === true;
    const worktree = ports.worktreeOf(folder);
    // A cd written from the worktree's top but registered from a subfolder (`cd backend` from
    // <worktree>/backoffice, 3 registrations refused on 2026-12-02) starts the job at the top when every folder is there.
    const start = [folder, worktree].find((each) => missingFolder(command, each, ports.exists) === null);
    if (start === undefined) {
      const top = worktree === folder ? '' : `, nor from ${worktree}, the top of its worktree`;
      return { refused: `job run starts in ${folder}, the folder it was registered from, where its cd finds no ${missingFolder(command, folder, ports.exists)}${top}. Nothing was registered: fix or drop the cd.` };
    }
    let job = sameJob(ports.state.jobs, { command, folder: start, session });
    const missed = job === undefined && wait ? endedUnanswered(ports, { command, folder: start, session }, asker) : undefined;
    if (missed !== undefined) {
      delete missed.asker.waits;
      save(ports);
      const { lines, failed } = outputOf(ports, missed.job);
      return { output: resultText(missed.job, lines, null, failed) };
    }
    const joined = job !== undefined;
    let drained = Promise.resolve();
    const known = job?.askers.find((each) => each.pane === asker.pane && each.paneProject === asker.paneProject);
    if (job === undefined) {
      const id = `j${ports.state.next}`;
      ports.state.next += 1;
      job = { id, command, folder: start, worktree, environment, askers: [asker], ...(session !== undefined && { session }), queuedAt: isoNow(ports), log: jobLog(ports.logFolder, id), state: 'queued' };
      ports.state.jobs.push(job);
      save(ports);
      drained = drain(ports);
    } else if (known === undefined) {
      job.askers.push(asker);
      save(ports);
    } else if (known.waits === true && !wait) {
      // The pane's own agent asked now, so the result is typed in as well as printed to the waiting command.
      delete known.waits;
    }
    if (wait) return waitFor(ports, job, known ?? asker);
    await drained;
    const queued = ports.state.jobs.filter((each) => each.state === 'queued');
    return { output: registeredText(job, queued.indexOf(job) + 1, ports.state.waits.get(job.id), joined) };
  },
});

const jobList = action<Ports, Record<string, never>, { output: string }>('job.list', {
  words: [],
  input: () => ({}),
  run: async (ports) => ({ output: listText(ports.state.jobs, ports.state.waits, ports.now()) }),
});

// A pane's cancel names it and its project; the manager's queues screen (source 'user', which only the
// screen's door sets) is you, and needs neither.
// You are CANCELLED_BY_YOU of no project. An agent in the sandbox cancels what its session asked for, no more.
type CancelInput = { id: string; pane: string; paneProject: string | null; session?: string };

function cancelInput({ id, pane, paneProject, source, session }: Record<string, unknown>): CancelInput | Refused {
  if (isFilledText(id) && source === 'user') return { id, pane: CANCELLED_BY_YOU, paneProject: null };
  return isFilledText(id) && isFilledText(pane) && isFilledText(paneProject) ? { id, pane, paneProject, ...(isFilledText(session) && { session }) } : { refused: 'job cancel needs the id job list prints' };
}

// A pane cancels only a job its own project registered; you cancel any. A queued job is withdrawn; a
// running one is stopped, its end told to every other pane that asked.
const jobCancel = action<Ports, CancelInput, { output: string }>('job.cancel', {
  words: [],
  input: cancelInput,
  async run(ports, { id, pane, paneProject, session }) {
    const job = ports.state.jobs.find((each) => each.id === id);
    if (job === undefined || job.state === 'done') return { refused: `no job ${id} is queued or running` };
    if (paneProject !== null && !job.askers.some((asker) => asker.paneProject === paneProject)) return { refused: `${id} was registered in another project` };
    if (session !== undefined && job.session !== session) return { refused: `${id} is not a job of this session` };
    job.cancelledBy = pane;
    if (job.state === 'running') {
      ports.kill(job);
      return { output: `stopping ${id}; every other pane that registered it is told` };
    }
    finish(ports, job, {});
    return { output: `withdrew ${id}` };
  },
});

// How often the gate looks again while a job waits: load and memory change with nothing to say so.
const LOOK_EVERY_MS = 5_000;

export type JobQueue = {
  run: BoundAction;
  list: BoundAction;
  cancel: BoundAction;
  // Every job as `job list` reads it, for the manager's queues screen.
  listed(): ListedJob[];
  // The job's log file, while the queue keeps the job.
  logOf(id: string): string | null;
  // The job's shell exited (job-runner.ts), with its code, null for none.
  ended(id: string, exitCode: number | null): void;
  // The pane's agent is no longer the one that asked: closed, released or run again. Its jobs' results
  // go to its project's main.
  forget(pane: string): void;
  // The queued and running jobs the pane's agent waits on, each as `job <id> (<command>)`, which its
  // turn's end counts as a pause the app wakes it from (session-requests.ts).
  waitingFor(pane: string): string[];
  // The pane host has said what it kept: each running job whose shell it kept goes on, and one it did
  // not ended while no app was there to hear it, its code read from its exit file. Then the queue starts
  // what it may, and looks again on a timer from now on.
  ready(kept: ReadonlySet<string>, writtenExit: (job: Job) => number | null): void;
};

export function jobQueue(saved: SavedJobs, main: JobQueuePorts): JobQueue {
  const ports: Ports = { ...main, state: { next: saved.next, jobs: [...saved.jobs], ready: false, waits: new Map(), draining: Promise.resolve(), waiters: new Map() } };
  const waiting = (pane: string) => ports.state.jobs.filter((job) => job.state !== 'done'
    && job.askers.some((asker) => !asker.gone && asker.waits !== true && ports.askerPane(asker) === pane));
  const run = bind(jobRun, ports);
  return {
    run: {
      ...run,
      async call(raw) {
        const result = await run.call(raw);
        if (isRefused(result)) recordRefusal(ports, raw, result.refused);
        return result;
      },
    },
    list: bind(jobList, ports),
    cancel: bind(jobCancel, ports),
    listed: () => listedJobs(ports.state.jobs, ports.state.waits, ports.worktreeRoots),
    logOf: (id) => ports.state.jobs.find((job) => job.id === id)?.log ?? null,
    ended: (id, exitCode) => end(ports, id, exitCode),
    forget(pane) {
      // Every asker of the pane, a wait's too: a restart drops `waits`, and would type its result into
      // the pane's next agent.
      const askers = ports.state.jobs.filter((job) => job.state !== 'done').flatMap((job) => job.askers)
        .filter((asker) => !asker.gone && ports.askerPane(asker) === pane);
      for (const asker of askers) asker.gone = true;
      if (askers.length > 0) save(ports);
    },
    waitingFor: (pane) => waiting(pane).map((job) => `job ${job.id} (${job.command})`),
    ready(kept, writtenExit) {
      if (ports.state.ready) return;
      ports.state.ready = true;
      for (const job of ports.state.jobs.filter((each) => each.state === 'running')) {
        if (kept.has(job.id)) watchCeiling(ports, job);
        else end(ports, job.id, writtenExit(job));
      }
      void drain(ports);
      setInterval(whileOn('job-queue', () => { if (ports.state.jobs.some((job) => job.state === 'queued')) void drain(ports); }), LOOK_EVERY_MS).unref();
    },
  };
}
