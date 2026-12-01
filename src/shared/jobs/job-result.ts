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

// How a job ended, in a few words.
export function endedText(job: EndedJob): string {
  if (job.cancelledBy !== undefined) {
    const by = job.cancelledBy === CANCELLED_BY_YOU ? 'you on the manager' : `pane ${job.cancelledBy}`;
    return `cancelled by ${by}${job.startedAt === undefined ? ' before it started' : ''}`;
  }
  if (job.failure !== undefined) return `did not start: ${job.failure}`;
  if (job.ceilingMinutes !== undefined) return `stopped at the ceiling of ${job.ceilingMinutes} minutes (settings jobs.ceilingMinutes), still running`;
  if (job.exitCode === null || job.exitCode === undefined) return 'ended with no exit code: the app\'s pane host stopped under it';
  return `exit ${job.exitCode}${took(job)}`;
}

// Whether endedText says the job passed: its command exited 0. Anything else, a cancel or a stop
// among them, is a failure on the card.
export function passedEnding(ended: string): boolean {
  return /^exit 0(?: after |$)/.test(ended);
}

// How many lines of a finished job's log its notice carries.
export const RESULT_LINES = 30;

export const EMPTY_LOG = 'The log is empty.';

// What is typed into the asking session when the job ends: what it was, how it ended, the end of its
// log and where the rest is. `lastLines` is the log's end, RESULT_LINES at most. `forMain` names the
// pane it was for, when it reaches the project's main because that pane is gone.
export function resultText(job: EndedJob, lastLines: readonly string[], forMain: string | null = null): string {
  const about = forMain === null ? '' : ` (registered from pane ${forMain}, which is no longer that agent's)`;
  const head = `job ${job.id} \`${job.command}\` in ${job.folder}${about}: ${endedText(job)}.`;
  if (job.startedAt === undefined || job.failure !== undefined) return head;
  const tail = lastLines.length === 0 ? EMPTY_LOG : `Last ${lastLines.length} lines:\n${lastLines.join('\n')}`;
  return `${head} ${tail}\nFull log: ${job.log}`;
}

// A notice resultText wrote, read back. `lines` and `log` are null for a job that never ran, whose
// notice carries neither.
export type JobResult = { id: string; command: string; folder: string; ended: string; lines: string[] | null; log: string | null };

const RESULT = new RegExp('^job (\\S+) `(.*?)` in ([^\\n]+?)(?: \\(registered from pane \\S+, which is no longer that agent\'s\\))?: ([^\\n]+?)\\.'
  + `(?: (?:${EMPTY_LOG.replace('.', '\\.')}|Last \\d+ lines:\\n([\\s\\S]*))\\nFull log: (.+))?$`);

export function jobResult(text: string): JobResult | null {
  const found = RESULT.exec(text);
  if (found === null) return null;
  const [, id, command, folder, ended, lines, log] = found;
  const ran = log !== undefined;
  return { id, command, folder, ended, lines: ran ? (lines === undefined ? [] : lines.split('\n')) : null, log: ran ? log : null };
}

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
