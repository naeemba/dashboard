import { duration } from '../app/age';

// What the job queue types into a session about a job (docs/jobs): its registration's first words and
// the notice of how it ended. Each is written here and read back here, by the Claude screen, which
// draws them as a job's card (docs/chat) where a terminal shows the text as it is. The session is
// sent the whole text either way.

// What of a job its notice tells. The queue's Job (main/jobs/jobs.ts) is one.
export type EndedJob = {
  id: string;
  command: string;
  folder: string;
  log: string;
  startedAt?: string;
  endedAt?: string;
  exitCode?: number | null;
  // Who cancelled it, a pane id or CANCELLED_BY_YOU, when it was.
  cancelledBy?: string;
  // Why it never started, when it did not.
  failure?: string;
  // The run-time ceiling it was stopped at, in minutes, when it was.
  ceilingMinutes?: number;
};

// The canceller of a job withdrawn or stopped on the manager's queues screen: no pane, so every pane
// that asked is told. A pane id is `<slot>:<index>`, never this.
export const CANCELLED_BY_YOU = 'you';

const took = (job: EndedJob) => (job.startedAt === undefined || job.endedAt === undefined ? '' : ` after ${duration(Date.parse(job.endedAt) - Date.parse(job.startedAt))}`);

// The words every ending endedText writes opens with, which jobResult anchors on to tell the folder from
// the ending when the folder holds a `: ` of its own.
const [EXITED, CANCELLED, NOT_STARTED, CEILING, NO_EXIT] = ['exit ', 'cancelled by ', 'did not start: ', 'stopped at the ceiling ', 'ended with no exit code'];
const ENDING_OPENINGS = [EXITED, CANCELLED, NOT_STARTED, CEILING, NO_EXIT];

// How a job ended, in a few words.
export function endedText(job: EndedJob): string {
  if (job.cancelledBy !== undefined) {
    const by = job.cancelledBy === CANCELLED_BY_YOU ? 'you on the manager' : `pane ${job.cancelledBy}`;
    return `${CANCELLED}${by}${job.startedAt === undefined ? ' before it started' : ''}`;
  }
  if (job.failure !== undefined) return `${NOT_STARTED}${job.failure}`;
  if (job.ceilingMinutes !== undefined) return `${CEILING}of ${job.ceilingMinutes} minutes (settings jobs.ceilingMinutes), still running`;
  if (job.exitCode === null || job.exitCode === undefined) return `${NO_EXIT}: the app's pane host stopped under it`;
  return `${EXITED}${job.exitCode}${took(job)}`;
}

// Whether the app failed the job rather than its command: endedText's not started, ceiling or no exit.
// A cancel is somebody's choice, an exit code the run's own answer. The friction log records these.
export function appFailed(job: EndedJob): boolean {
  return job.cancelledBy === undefined && (job.failure !== undefined || job.ceilingMinutes !== undefined || job.exitCode == null);
}

// Whether endedText says the job passed: its command exited 0. Anything else, a cancel or a stop
// among them, is a failure on the card.
export function passedEnding(ended: string): boolean {
  return ended.startsWith(`${EXITED}0`) && /^(?: after |$)/.test(ended.slice(EXITED.length + 1));
}

// Whether endedText says somebody cancelled the job: a choice, not a failure, which the job's mark
// shows apart from one.
export const cancelledEnding = (ended: string): boolean => ended.startsWith(CANCELLED);

// Whether endedText says the job failed: anything but a pass or a cancel.
export const failedEnding = (ended: string): boolean => !passedEnding(ended) && !cancelledEnding(ended);

// How long a failed job stays a need after it ended, and so how long the queue keeps it past DONE_KEPT.
export const FAILED_JOB_MS = 60 * 60_000;

// endedText cut to how it ended, without why or how long: `exit 2`, `cancelled`, `did not start`. The
// manager's queues screen shows it beside a failed job; the whole ending is under the selected row.
export function shortEnding(ended: string): string {
  if (ended.startsWith(EXITED)) return ended.split(' after ')[0];
  const opening = ENDING_OPENINGS.find((each) => ended.startsWith(each));
  return opening === undefined ? ended : opening.replace(/(?: by)? $|: $/, '');
}

// How many lines of a finished job's log its notice carries.
export const RESULT_LINES = 30;

export const EMPTY_LOG = 'The log is empty.';

// A log's end as a viewer shows it: its lines, or that it has none.
export const logEnd = (lines: readonly string[]): readonly string[] => (lines.length === 0 ? [EMPTY_LOG] : lines);

const FAILED = 'Failed:';

// Whether the job's command ran, so it has a log to tell.
export const ran = (job: EndedJob): boolean => job.startedAt !== undefined && job.failure === undefined;

// What is typed into the asking session when the job ends: what it was, how it ended, what its log
// says failed, the end of its log and where the rest is. `lastLines` is the log's end, RESULT_LINES at
// most; `failed` what failed in it (main/jobs/job-failures.ts), empty for a pass. `forMain` names the
// pane it was for, when it reaches the project's main because that pane is gone. How it ended is the
// last line too (jobs-decision-15): a subagent that piped `job run --wait` through tail cut the first
// and read a pass from the end of a log.
export function resultText(job: EndedJob, lastLines: readonly string[], forMain: string | null = null, failed: readonly string[] = []): string {
  const about = forMain === null ? '' : ` (registered from pane ${forMain}, which is no longer that agent's)`;
  const ended = endedText(job);
  const head = `job ${job.id} \`${job.command}\` in ${job.folder}${about}: ${ended}.`;
  if (!ran(job)) return head;
  const lead = failed.length === 0 ? '' : `${FAILED}\n${failed.join('\n')}\n`;
  const tail = lastLines.length === 0 ? EMPTY_LOG : `Last ${lastLines.length} lines:\n${lastLines.join('\n')}`;
  return `${head} ${lead}${tail}\nFull log: ${job.log}\njob ${job.id}: ${ended}`;
}

// A notice resultText wrote, read back. `lines` and `log` are null for a job that never ran, whose
// notice carries neither. A Failed block is skipped: the card draws the end of the log.
export type JobResult = { id: string; command: string; folder: string; ended: string; lines: string[] | null; log: string | null };

// The command may span lines; the folder ends at the `: ` an ending opens after, not at its own. A
// notice from before the verdict line ends at its log.
const RESULT = new RegExp('^job (\\S+) `([\\s\\S]*?)` in ([^\\n]+?)(?: \\(registered from pane \\S+, which is no longer that agent\'s\\))?: ((?:'
  + ENDING_OPENINGS.join('|') + ')[^\\n]*?)\\.'
  + `(?: (?:${FAILED}\\n[\\s\\S]*?\\n)?(?:${EMPTY_LOG.replace('.', '\\.')}|Last \\d+ lines:\\n([\\s\\S]*))\\nFull log: (.+)(?:\\njob \\S+: [^\\n]*)?)?$`);

export function jobResult(text: string): JobResult | null {
  const found = RESULT.exec(text);
  if (found === null) return null;
  const [, id, command, folder, ended, lines, log] = found;
  const logged = log !== undefined;
  return { id, command, folder, ended, lines: logged ? (lines === undefined ? [] : lines.split('\n')) : null, log: logged ? log : null };
}

// A result's one line, the title the Claude screen gives it in the conversation and in the queue strip.
export const resultTitle = (result: JobResult): string => `job ${result.id} ${result.command}: ${result.ended}`;

// The first words of a registration's answer (registeredText in main/jobs/jobs.ts), naming the job.
const [JOINED, REGISTERED] = ['already registered as', 'registered'];

export function registeredLead(id: string, joined: boolean): string {
  return `${joined ? JOINED : REGISTERED} job ${id}, `;
}

// The job a tool call's output registered, read from registeredLead's words at the start of a line:
// the `job run` command's output, or the job_run tool's answer. Null for any other output.
export function registeredJob(output: string): string | null {
  return new RegExp(`(?:^|\\n)(?:${JOINED}|${REGISTERED}) job ([^\\s,]+), `).exec(output)?.[1] ?? null;
}
