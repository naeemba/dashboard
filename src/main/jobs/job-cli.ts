import { DEFAULT_JOB_SETTINGS } from '../../shared/settings/job-settings';
import { flagOf, readFlagWords } from '../command/flags';

// The `job` command's words (docs/jobs): what it takes and what each spelling means. Read by the
// command itself, so a typo is answered without the app, and by the app's door (job-requests.ts),
// which reads the request it sends. `dashboard job` is its one door, and the job_ tools of the
// dashboard MCP server run it.

// The first word on the session socket of a job request: [JOB_REQUEST, pane, the pane's project,
// the request as JSON].
export const JOB_REQUEST = 'job-request';

// Whether the words are a `job list`, a read the app takes across builds (app-handshake.ts). Read by its
// verb, not its spelling, so a field a later build adds to it is still a list.
export function isJobListRequest(args: readonly string[]): boolean {
  if (args[0] !== JOB_REQUEST) return false;
  try {
    return (JSON.parse(args[3] ?? '') as { verb?: unknown } | null)?.verb === 'list';
  } catch {
    return false;
  }
}

// The Bash tool's longest timeout, which a `job run --wait` call is told to set, in milliseconds.
export const LONGEST_BASH_MS = 600_000;

export const OUTSIDE_PANE = 'job runs only in a pane the app opened, whose agent it types the result into: outside one,'
  + ' run the command yourself';

export const JOB_USAGE = `job — the app's queue of heavy runs, one machine-wide: whole test suites, builds, typechecks and lints

  job run -- <command>      register the command, to run in this folder with this call's environment
  job run --wait -- <cmd>   register it and wait for its end, then print its result: for a workflow
                            subagent, which nothing can wake; run with the Bash timeout at ${LONGEST_BASH_MS},
                            never in the background or piped: the answer is already the log's end,
                            how the job ended its first and last line
  job list                  every job running, then queued with why it waits, then the latest done
  job cancel <id>           withdraw a queued job, or stop a running one

An agent of a session the app started never runs a heavy command in its own call: the guard refuses
it, naming the job run line, or registers it itself when the line is the run alone. run answers at once with the job's id and place: end your turn there.
When the job ends its exit code, last lines and log path are typed into the session that registered
it, or told to the project's main once that pane is another agent's. Never wait, poll or sleep for one.
The same command again in the same folder answers the job already registered; one worktree runs one
job at a time. ${DEFAULT_JOB_SETTINGS.slots} jobs run at once by default (settings jobs.slots), a heavy run outside the queue
counted as one, and a further one starts only while the load is under jobs.loadPerCore per core
(${DEFAULT_JOB_SETTINGS.loadPerCore}) and jobs.memoryGigabytes (${DEFAULT_JOB_SETTINGS.memoryGigabytes}) of memory is available. run takes the command
quoted whole: job run -- 'cd web && pnpm test && npx eslint src/a.ts'. One of checks it knows and the cd before them
runs with no auto mode verdict; any other heavy command (job run -- 'codegraph index .') is judged by auto mode
first, as it would be run directly. It refuses a server, a watcher
or docker compose up without -d, which never end, and a job still running after jobs.ceilingMinutes
(${DEFAULT_JOB_SETTINGS.ceilingMinutes}) is stopped.`;

// Said by the start-task skill, the review's prompt and every session's system prompt (dispatch.ts):
// eight panes running their own checks at once took the load to 57-80 on 16 cores and OOM-killed tsc
// twice (retro 2.62.0), so a heavy run goes to the app's job queue (docs/jobs), and the guard refuses
// one in an agent's own call (workflow/heavy-runs.ts). HEAVY_RUN_KINDS opens a subagent's line too
// (heavy-runs.ts's SUBAGENT_HEAVY_RUNS), and LIGHT_RUNS says what runs in the call to both, so the two
// never name heavy runs apart.
export const HEAVY_RUN_KINDS = 'A whole test suite, build, typecheck or lint (`pnpm check`, `pnpm test`, `tsc`, `eslint .`)'
  + ' never runs in your own Bash call';
// The most folders a targeted run names (jobs-decision-13): 2 or 3 were most of 32 refusals in a day,
// each a rerun of the folders an edit touched (2026-12-07).
export const MOST_FOLDERS = 3;
export const LIGHT_RUNS = `Test files, a filter or up to ${MOST_FOLDERS} folders (never \`.\` or \`src\`) still run in your own call:`
  + ' that is how to tell a failure from load. A `NAME=literal` set as a command of its own earlier on the line is read as its value; one set by `$( )` is not. An edit on'
  + ' the line of a refused run does not run either: run it in a call of its own first. A light check of no kind the queue'
  + ' knows (`python3 x.py --check`) runs in your own call too; a heavy command of no kind it knows (`codegraph index .`)'
  + ' goes to job run all the same, where auto mode judges the call.';

export const HEAVY_RUNS = `${HEAVY_RUN_KINDS}: register it with`
  + ' `node "$DASHBOARD_COMMAND" job run -- \'<command>\'`'
  + ' (or the job_run tool), which answers with its job id at once, then end your turn. The app runs it'
  + ' a few at a time on the machine and types its exit code, last lines and log path into this session'
  + ` when it ends; never wait, poll or sleep for it. ${LIGHT_RUNS} \`job list\` says where each job stands.`
  + ' A subagent you start cannot end its turn to wait: tell it to run'
  + ' `node "$DASHBOARD_COMMAND" job run --wait -- \'<command>\'` in a Bash call of its own, never in the background or piped.';

export const NO_COMMAND = 'job run needs a command: job run -- <command>';

export type JobCommand =
  | { verb: 'run'; command: string; wait: boolean }
  | { verb: 'list' }
  | { verb: 'cancel'; id: string };

// What the command sends: the command with the folder it runs in and the environment it runs with.
export type JobRequest =
  | { verb: 'run'; command: string; wait: boolean; folder: string; environment: Record<string, string> }
  | { verb: 'list' }
  | { verb: 'cancel'; id: string };

type Parsed = { ok: true; command: JobCommand } | { ok: false; message: string };

const refuse = (message: string): Parsed => ({ ok: false, message });

// `run`'s words are the command, after a `--` when there is one: `job run -- pnpm test` and `job run
// 'pnpm test'` register the same job. The flags before them, `--wait` only, are read until the first
// word that is none, a `--` included, so the command's own flags stay its own.
export function parseJobCommand(words: readonly string[]): Parsed {
  const [verb, ...rest] = words;
  if (verb === 'run') {
    const first = rest.findIndex((word) => flagOf(word) === null);
    const end = first === -1 ? rest.length : first;
    const flags = readFlagWords(rest.slice(0, end), [], ['wait']);
    if ('message' in flags) return refuse(flags.message);
    const command = rest.slice(end).join(' ').replace(/^--(?:\s|$)/, '').trim();
    return command === '' ? refuse(NO_COMMAND) : { ok: true, command: { verb, command, wait: flags.flags.length > 0 } };
  }
  if (verb === 'list') return rest.length === 0 ? { ok: true, command: { verb } } : refuse('job list takes no words');
  if (verb === 'cancel') return rest.length === 1 && /^j\d+$/.test(rest[0]) ? { ok: true, command: { verb, id: rest[0] } } : refuse('job cancel takes one job id, as job list prints it: j12');
  return refuse(JOB_USAGE);
}
