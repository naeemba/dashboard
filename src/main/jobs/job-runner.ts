import { closeSync, existsSync, mkdirSync, openSync, readSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { MAIN_INDEX, paneFromId } from '../../shared/panes/terminals';
import type { JobSettings } from '../../shared/settings/job-settings';
import { jobQueue, type JobQueue } from '../actions/job/job-queue';
import { readText } from '../app/missing-file';
import { paneOfKey, type SpawnRequest, type Survivor } from '../panes/pane-host-protocol';
import type { PaneShell } from '../panes/pane-shell';
import type { ScopedCommand, ScopeRequest } from '../processes/scope';
import { temporaryEnvironment, type TemporaryFolders } from '../command/pane-temporary';
import { livePane } from '../workers/own-pane';
import { repositoryTop } from '../workflow/hook-answer';
import { projectName } from '../workers/project-names';
import { exitFile, JOB_HOST_FOLDER, jobArguments, jobKey, jobLog, lastLines, writtenExit } from './job-command';
import { JOBS_FILE, readJobs, writeJobs } from './job-store';
import type { Job, MachineReading } from './jobs';
import { RESULT_LINES } from '../../shared/jobs/job-result';
import { failedLines } from './job-failures';
import { recordFriction } from '../friction/friction-log';

// The job queue (actions/job/job-queue.ts) on main's pieces: its file and logs in the app's user data,
// each run a headless pane of the pane host in a `job` scope (jobs-decision-3), and its result typed
// into the asking pane's session, main's queue for a main. Wiring only: what it decides is the queue's.

export type JobRunnerMain = {
  userData: string;
  settings(): JobSettings;
  // The machine now (job-gate.ts's readMachine).
  machine(jobPids: ReadonlySet<number>): MachineReading;
  host: { spawn(request: SpawnRequest): PaneShell; adopt(projectPath: string): { survivor: Survivor; shell: PaneShell }[]; killKept(key: string): void };
  scoped(request: ScopeRequest): Promise<ScopedCommand>;
  // Each job's own temporary folder, held by its key until it ends: not the asking pane's, which goes
  // when that pane closes, and a job outlives the pane that asked for it (pane-temporary.ts).
  temporary: TemporaryFolders;
  // A stopped job's scope stopped, through stopOrWarn as every scope stop is (pane close's), logged
  // as `action`: job.cancel, or job.ceiling for one stopped at the run-time ceiling.
  stopJobScope(unit: string, action: string): void;
  slotOfProject(projectPath: string): number;
  // Whether a worker pane's agent still runs: a Claude screen, or Claude Code in a shell that is up.
  workerAlive(pane: string): boolean;
  // The text as a worker's next prompt: its screen's, or typed into its terminal (panePrompt).
  promptWorker(pane: string, text: string): void;
  // A message into the main session of the page in that slot, queued behind its turn.
  tellMain(slot: number, text: string): void;
  // The jobs changed, for the manager's queues screen.
  changed(): void;
};

// How many of a log's last lines the queues screen opens.
const SHOWN_LINES = 500;

// How much of a log's end is read per line wanted: 60 KB for RESULT_LINES, about 1 MB for SHOWN_LINES,
// far more than any real output's lines.
const BYTES_PER_LINE = 2 * 1024;

// How much of a failing log's end failedLines reads: a whole test or type-check run's output.
const FAILED_BYTES = 4 * 1024 * 1024;

// The log's last `bytes`, empty when it cannot be read. A read that began mid-log drops the line it
// began in, which is cut, maybe mid-character; when that line is all it read, its tail is kept, the
// cut character's U+FFFD stripped.
function logEnd(log: string, bytes: number): string {
  let descriptor: number | null = null;
  try {
    descriptor = openSync(log, 'r');
    const size = statSync(log).size;
    const length = Math.min(size, bytes);
    const buffer = Buffer.alloc(length);
    readSync(descriptor, buffer, 0, length, size - length);
    const text = buffer.toString('utf8');
    const cut = text.indexOf('\n');
    return length === size ? text : cut === -1 ? text.replace(/^\uFFFD+/, '') : text.slice(cut + 1);
  } catch {
    return '';
  } finally {
    if (descriptor !== null) closeSync(descriptor);
  }
}

const tailOf = (log: string, count: number) => lastLines(logEnd(log, count * BYTES_PER_LINE), count);

export type JobRunner = JobQueue & {
  start(): void;
  // The end of a job's log for the queues screen's Enter, or null for a job the queue no longer keeps.
  logTail(id: string): { log: string; lines: string[] } | null;
};

export function jobRunner(main: JobRunnerMain): JobRunner {
  const logFolder = path.join(main.userData, 'jobs');
  const file = path.join(main.userData, JOBS_FILE);
  // Each running job's shell, by job id.
  const shells = new Map<string, PaneShell>();
  const isMain = (pane: string) => paneFromId(pane).index === MAIN_INDEX;

  function listen(id: string, shell: PaneShell): void {
    shells.set(id, shell);
    // The output goes to the log, so the pane's own stream is only drained, never kept.
    shell.onData(() => undefined);
    // The code the wrapper wrote, not the shell's: a shell the pane host was lost under exits too, with
    // no file written, and its job ended with no code rather than as a failing run.
    shell.onExit(() => {
      shells.delete(id);
      main.temporary.release(jobKey(id));
      queue.ended(id, writtenExit(readText(exitFile(jobLog(logFolder, id)))));
    });
  }

  const queue = jobQueue(readJobs(file), {
    save(saved) {
      writeJobs(file, saved);
      main.changed();
    },
    changed: main.changed,
    settings: main.settings,
    machine: main.machine,
    worktreeOf: (folder) => repositoryTop(folder, existsSync) ?? folder,
    exists: existsSync,
    logFolder,
    async spawn(job) {
      mkdirSync(logFolder, { recursive: true });
      rmSync(exitFile(job.log), { force: true });
      const { file: program, args } = jobArguments(job.command, job.log, job.environment);
      const environment = { ...job.environment, ...temporaryEnvironment(main.temporary.take(jobKey(job.id))) };
      const scoped = await main.scoped({ kind: 'job', id: `${projectName(job.askers[0].paneProject)}-${job.id}`, projectPath: job.askers[0].paneProject, file: program, args, environment });
      listen(job.id, main.host.spawn({
        key: jobKey(job.id), file: program, args, scope: scoped.unit === null ? undefined : scoped,
        cwd: job.folder, env: environment, cols: 160, rows: 48,
      }));
      return scoped.unit;
    },
    pidOf: (id) => shells.get(id)?.pid || null,
    kill(job) {
      const shell = shells.get(job.id);
      if (shell === undefined) main.host.killKept(jobKey(job.id));
      else shell.kill();
      if (job.unit) main.stopJobScope(job.unit, job.ceilingMinutes === undefined ? 'job.cancel' : 'job.ceiling');
    },
    output(log, passed) {
      if (passed) return { lines: tailOf(log, RESULT_LINES), failed: [] };
      const text = logEnd(log, FAILED_BYTES);
      return { lines: lastLines(text, RESULT_LINES), failed: failedLines(text) };
    },
    askerPane(asker) {
      const pane = livePane(main, asker.pane, asker.paneProject);
      return typeof pane === 'string' ? pane : null;
    },
    // A main's pane is live while its page is open, which livePane has answered already.
    agentIn: (pane) => isMain(pane) || main.workerAlive(pane),
    prompt: (pane, text) => (isMain(pane) ? main.tellMain(paneFromId(pane).slot, text) : main.promptWorker(pane, text)),
    tellMain(projectPath, text) {
      const slot = main.slotOfProject(projectPath);
      if (slot !== -1) main.tellMain(slot, text);
    },
    now: Date.now,
    friction: (draft) => { recordFriction(main.userData, draft); },
    // Unref'd: a ceiling an hour off holds no quit.
    after: (ms, run) => { setTimeout(run, ms).unref(); },
  });

  return {
    ...queue,
    logTail(id) {
      const log = queue.logOf(id);
      return log === null ? null : { log, lines: tailOf(log, SHOWN_LINES) };
    },
    // Once the pane host has said what it kept: the jobs it kept running are listened to again.
    start() {
      const kept = main.host.adopt(JOB_HOST_FOLDER).map(({ survivor, shell }) => {
        const id = `j${paneOfKey(survivor.key).index}`;
        listen(id, shell);
        return id;
      });
      queue.ready(new Set(kept), (job: Job) => writtenExit(readText(exitFile(job.log))));
    },
  };
}
