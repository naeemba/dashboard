import { PANE_ID_SOURCE } from '../panes/terminals';
import { PANE_ADDRESS, paneLink } from './pane-link';

// What the app tells main about a worker it dispatched that stopped and stayed stopped without
// reporting (stop-notices.ts). The hook knows nothing of what the worker did, so it names the worker
// and where to look. Main reads it as a prompt; the Claude screen draws it as a status line, since
// nobody typed it. A worker still paused on its own background work at the ceiling has not stopped,
// and saying so would invite main to release it and kill the work it waits on. Both ends of the last
// message the worker ended a turn with says what it got to, so main need not read its session log;
// `pane report` prints more of it. `row` is the worker's line as `pane status` prints it, without its
// report (status-lines.ts's paneRow): its state, folder, card, branch and pull request, so main need not
// run pane list and gh pr list after every notice.
// `ended` is why its session ended on its own, for a worker whose Claude died rather than stopped
// (the out-of-memory kill among them, out-of-memory.ts), so main is not left to guess from a bare stop.
// A worker that finished with a last message is not asked to send a report of its own (reportAsk):
// that message is its report, so main gets it lines and all, cut in its middle past NOTICE_KEPT.
export function doneReport(name: string, id: string, row: string, paused = false, lastMessage?: string, ended?: string): string {
  if (!paused && ended === undefined && lastMessage !== undefined) {
    const kept = cut(lastMessage, NOTICE_KEPT);
    const whole = kept === lastMessage ? '' : ` ${wholeAt(id)}`;
    return `${name} in pane ${id} (${paneLink(id)}) ${FINISHED} ${ROW}${row}. ${REPORT}${whole}\n\n${kept}`;
  }
  const what = paused ? PAUSED : STOPPED;
  const why = ended === undefined ? '' : ` ${ENDED}${oneLineTail(ended, NOTICE_ONE_LINE).replace(/\.$/, '')}.`;
  const said = lastMessage === undefined ? '' : ` ${LAST_SAID}${oneLineCut(lastMessage, NOTICE_ONE_LINE)}`;
  return `${name} in pane ${id} (${paneLink(id)}) ${what} ${ROW}${row}.${why}${said}`;
}

// The tool call a stalled worker is still in (stall.ts): its name, what its input says it does (a
// Bash call's description or command, an agent's description), and how long it has run.
export type ToolRunning = { name: string; about: string; minutes: number };

// What main is told, once, of a worker at work that has gone silent (stall.ts): drawn as a status line
// like a stop's, since nobody typed it. A call still running is named, so main can tell a long check
// from a hang before it releases the pane: a release on a bare `no sign of life` once ended a worker's
// run and its replacement did the work again.
export function stallNotice(name: string, id: string, minutes: number, row: string, tool?: ToolRunning): string {
  const what = tool === undefined ? STALLED
    : `${tool.name} has been running ${tool.minutes} minutes${tool.about === '' ? '' : `: ${tool.about}`}. ${TOOL_STALLED}`;
  return `${name} in pane ${id} (${paneLink(id)}) has shown no sign of life for ${minutes} minutes: ${what} ${ROW}${row}.`;
}

// How much of a worker's last message its notice carries: the app keeps all of it for `pane report`
// (the longest of 20 reports read ran 8,813 characters). A finished notice carries NOTICE_KEPT of it,
// and a paused or ended one NOTICE_ONE_LINE on one line (workers-decision-21).
const NOTICE_KEPT = 4000;
const NOTICE_ONE_LINE = 600;

export function tail(text: string, characters: number): string {
  return text.length <= characters ? text : `…${text.slice(-characters)}`;
}

// A text cut to `characters` in its middle, with a mark saying how much went: a worker opens its report
// with the outcome and the pull request and ends it with its caveats, so both ends stay.
export function cut(text: string, characters: number, gap = '\n\n'): string {
  if (text.length <= characters) return text;
  const head = Math.ceil(characters / 2);
  const mark = `… ${(text.length - characters).toLocaleString('en-US')} characters cut …`;
  return `${text.slice(0, head)}${gap}${mark}${gap}${text.slice(text.length - (characters - head))}`;
}

// Both ends of a worker's last message on one line, as `pane list --reports` adds it to the pane's
// line: short, so a list of ten workers stays a screen, and with no tab or newline to break the columns.
const LIST_KEPT = 200;
export const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();
export const oneLineCut = (text: string, characters = LIST_KEPT) => cut(oneLine(text), characters, ' ');
// Why a session ended is at the end of what it printed, so that keeps its tail.
const oneLineTail = (text: string, characters: number) => tail(oneLine(text), characters);

// How long a pause may last before main is told anyway (stop-notices.ts): a worker that left a dev
// server or a watcher running and forgot to report is never woken, so no later stop would come.
export const PAUSE_CEILING_MS = 30 * 60 * 1000;

const UNREPORTED = 'without sending you a report.';
const IF_REPORTED = 'If it sent you a report, that says what it did;';
const LAST_SAID = 'Its last message: ';
const FINISHED = 'has finished its turn with nothing left running.';
const REPORT = 'Its report, the last message it ended the turn with:';
const wholeAt = (id: string) => `It is cut in its middle here: \`pane report ${id}\` prints the whole of it, after a release too, until another worker takes the pane.`;
const ENDED = 'Its session ended on its own: ';
const ROW = 'Its `pane status` line: ';
// Added to the row of a worker whose card's review waits behind the usage cap (session-requests.ts):
// main told five times that a review starts next while the cap held each for up to 53 minutes.
export const REVIEW_HELD = 'review queued behind the usage cap';
const STOPPED = `has stopped ${UNREPORTED}`;
const PAUSED = `has been paused for ${PAUSE_CEILING_MS / 60_000} minutes, waiting on its own background work, ${UNREPORTED}`;
const STALLED = 'no prompt has gone in and no tool has finished. It may be stuck, on a test that never ends '
  + 'for one. It keeps its pane: look at it, send it word or release it.';
const TOOL_STALLED = 'It may be stuck or only slow, a long check for one. It keeps its pane: look at it before you '
  + 'release it, since a release ends that run.';
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// How every worker's notice opens, written once so a change to it reaches every parser below. Its
// groups are the worker, its pane, and the pane id inside the link.
const NOTICE_START = `^(\\S+) in pane (${PANE_ID_SOURCE}) \\(${PANE_ADDRESS.source}\\) `;

// The last wording is the one main was sent at every turn end before the grace period, and the
// `pane list` tail the one every notice ended with before it carried the worker's row, both still in
// the conversations saved then.
const DONE_REPORT = new RegExp(`${NOTICE_START}`
  + `(?:${escape(STOPPED)}|${escape(PAUSED)}|has shown no sign of life for \\d+ minutes: (?:${escape(STALLED)}|`
  + `\\S+ has been running \\d+ minutes(?:: .*)?\\. ${escape(TOOL_STALLED)})|`
  + `was closed by the app, [^,]+\\. ${escape(IF_REPORTED)}|`
  + `has finished its turn\\. ${escape(IF_REPORTED)}|${escape(FINISHED)})`
  + ` (?:\`pane list\` shows where every worker stands\\.(?: ${escape(LAST_SAID)}.*)?|${escape(ROW)}[\\s\\S]*)$`);

// The line every prompt main hands a worker ends with (workerPrompt in dispatch.ts), and so what a
// worker's prompt hook reads to tell main's prompt from one you typed (prompt-source.ts). It is
// matched on a line of its own anywhere in the prompt, not only at the end: queued prompts may reach
// the hook joined into one, with yours after main's, and a main's prompt read as yours leaves main
// waiting on a worker that finished, while the other mistake costs one extra notice.
// The worker sends nothing itself: the turn it ends with nothing left running is its report, which
// main is handed as doneReport's notice. The SendMessage line every prompt carried before that is
// still read, in a worker resumed from then.
const REPORT_ASK = 'When done, end your turn with your report to ';
const REPORT_ASKED = ', saying what you did: the app hands it your last message.';
const SENDMESSAGE_ASK = 'SendMessage to ';
const SENDMESSAGE_ASKED = ' when done, saying what you did.';
export const reportAsk = (mainName: string) => `${REPORT_ASK}${mainName}${REPORT_ASKED}`;
const ASKS_FOR_REPORT = new RegExp(`(?:^|\\n)[ \\t]*(?:${escape(REPORT_ASK)}\\S+${escape(REPORT_ASKED)}`
  + `|${escape(SENDMESSAGE_ASK)}\\S+${escape(SENDMESSAGE_ASKED)})[ \\t]*(?:\\r?\\n|$)`);

export function asksForReport(prompt: string): boolean {
  return ASKS_FOR_REPORT.test(prompt);
}

// Whether a prompt is one doneReport wrote, or the close notice of a build before workers-decision-1
// dropped its timer, live or read back from a saved conversation.
export function isDoneReport(text: string): boolean {
  return DONE_REPORT.test(text);
}

// A finished worker's notice as doneReport wrote it, in its parts: the worker, its pane, its `pane
// status` row, the folder that row names (its fourth field, status-lines.ts paneRow) and its report.
// Read back here beside the wording, so the screen's fold of it
// (report-line.ts) cannot drift from what is sent. Any other notice is null.
const FINISHED_NOTICE = new RegExp(`${NOTICE_START}`
  + `${escape(FINISHED)} ${escape(ROW)}(.*)\\. ${escape(REPORT)}[^\\n]*\\n\\n([\\s\\S]*)$`);

export function finishedReport(text: string): { name: string; pane: string; row: string; folder: string; report: string } | null {
  const found = FINISHED_NOTICE.exec(text);
  if (found === null) return null;
  const [, name, pane, , row, report] = found;
  return { name, pane, row, folder: row.split('\t')[3] ?? '', report };
}

// Any worker's notice (doneReport, stallNotice) in its parts: the worker, its pane, what follows the
// pane's link, and why its session ended when doneReport said so. Read here beside the wording, as
// finishedReport is. Any other notice is null.
const WORKER_NOTICE = new RegExp(`${NOTICE_START}([\\s\\S]*)$`);
// Read only where doneReport writes it, after a stop's or a pause's row and before its last message:
// a worker's own words or a stalled tool's command may quote the clause, and read anywhere they name a
// live worker's session ended. The reason may hold a full stop of its own, so it runs to the last one.
const ENDED_CLAUSE = new RegExp(`^(?:${escape(STOPPED)}|${escape(PAUSED)}) ${escape(ROW)}.*?\\. ${escape(ENDED)}(.*)\\.$`);
const endedReason = (rest: string) => ENDED_CLAUSE.exec(rest.split(` ${LAST_SAID}`)[0])?.[1];

export function workerNotice(text: string): { name: string; pane: string; rest: string; ended: string | undefined } | null {
  const found = WORKER_NOTICE.exec(text);
  if (found === null) return null;
  const [, name, pane, , rest] = found;
  return { name, pane, rest, ended: endedReason(rest) };
}
