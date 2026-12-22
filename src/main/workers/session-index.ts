import { isPaneConversation, resumable } from './claude-resume';
import { isRecord } from '../../shared/app/is-record';
import type { SessionPage, SessionRecord, SessionReport } from '../../shared/drawer/drawer';
import { isPaneKind, type PaneKind } from '../../shared/panes/pane-kind';
import { isFilledText } from '../actions/input';
import { isNoChoice, workerChoiceOf, type WorkerChoice } from '../../shared/workers/worker-choice';

// The app's own record of every Claude conversation it started, by project, which is what the drawer
// lists and resumes from. Kept in the app's user data, never in .dashboard/: sessions are one person's
// and board.json is tracked. session-index-store.ts is the file; this is every rule about its rows.

export type SessionIndex = Readonly<Record<string, readonly SessionRecord[]>>;

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

// A row read back from disk. The id is typed into a shell by a resume, so it is held to the shape
// claude-resume.ts holds every resumed id to; anything else in a hand-edited file is dropped.
function isSessionRecord(value: unknown): value is SessionRecord {
  if (!isRecord(value)) return false;
  const { id, label, directory, card, kind, choice, startedAt, lastUsedAt } = value;
  return isPaneConversation({ session: id, directory })
    && isFilledText(label)
    && (card === null || typeof card === 'string')
    && (kind === undefined || isPaneKind(kind))
    && (choice === undefined || workerChoiceOf(choice) !== undefined)
    && isNumber(startedAt) && isNumber(lastUsedAt);
}

function isSessionReport(value: unknown): value is SessionReport {
  if (!isRecord(value)) return false;
  const { outcome, pullRequest, fromOutcome } = value;
  return typeof outcome === 'string' && (pullRequest === undefined || typeof pullRequest === 'string')
    && (fromOutcome === undefined || typeof fromOutcome === 'boolean');
}

// Memory's two fields are kept only when they read right; a bad one is dropped, never its row, which a
// resume still needs.
function withMemoryRead(row: SessionRecord): SessionRecord {
  const { removedAt, report, ...rest } = row;
  return { ...rest, ...(isNumber(removedAt) && { removedAt }), ...(isSessionReport(report) && { report }) };
}

export function parseSessionIndex(value: unknown): SessionIndex {
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([projectPath, rows]) => (
    Array.isArray(rows) ? [[projectPath, rows.filter(isSessionRecord).map(withMemoryRead)]] : []
  )));
}

// A conversation the app started or saw begin: a new row labelled `<slug>-<n>`, or, for an id the
// project already has, the same row used again. `n` counts the project's rows, which are never removed,
// so a label is never handed out twice: a removal only moves a row into Memory.
export function withSession(
  index: SessionIndex, projectPath: string, slug: string,
  session: { id: string; directory: string; card: string | null; at: number; kind?: PaneKind; choice?: WorkerChoice },
): SessionIndex {
  const rows = index[projectPath] ?? [];
  if (rows.some((row) => row.id === session.id)) return withUse(index, projectPath, session.id, session.at);
  const row: SessionRecord = {
    id: session.id, label: `${slug}-${rows.length + 1}`, directory: session.directory, card: session.card,
    ...(session.kind === undefined ? {} : { kind: session.kind }),
    ...(session.choice === undefined || isNoChoice(session.choice) ? {} : { choice: session.choice }),
    startedAt: session.at, lastUsedAt: session.at,
  };
  return { ...index, [projectPath]: [...rows, row] };
}

function withRow(index: SessionIndex, projectPath: string, id: string, change: (row: SessionRecord) => SessionRecord): SessionIndex {
  const rows = index[projectPath];
  if (rows === undefined || !rows.some((row) => row.id === id)) return index;
  return { ...index, [projectPath]: rows.map((row) => (row.id === id ? change(row) : row)) };
}

export function withUse(index: SessionIndex, projectPath: string, id: string, at: number): SessionIndex {
  return withRow(index, projectPath, id, (row) => ({ ...row, lastUsedAt: Math.max(row.lastUsedAt, at) }));
}

// The conversation started or resumed as `kind`, in whichever project holds it, which is what the next
// resume opens it as. The same index back when it already said so, or no project holds it.
export function withKind(index: SessionIndex, id: string, kind: PaneKind): SessionIndex {
  const projectPath = projectOf(index, id);
  if (projectPath === undefined || index[projectPath]?.find((row) => row.id === id)?.kind === kind) return index;
  return withRow(index, projectPath, id, (row) => ({ ...row, kind }));
}

// How stale a running session's last use may get before a sweep moves it. The sweep runs every half
// minute and the drawer shows ages in minutes, so moving it every sweep would rewrite the file for
// nothing a row could show.
export const LIVE_USE_STEP_MS = 5 * 60_000;

// The live sessions a token sweep found, each marked used now in whichever project holds it. The same
// index back when no row moved, so the caller can skip a write that changes nothing.
export function withLive(index: SessionIndex, live: Iterable<string>, at: number): SessionIndex {
  const ids = new Set(live);
  // A row in Memory found running moves at once, which brings it back to Sessions (inMemory).
  const stale = (row: SessionRecord): boolean => ids.has(row.id) && (at - row.lastUsedAt >= LIVE_USE_STEP_MS || inMemory(row));
  const moved = Object.entries(index).filter(([, rows]) => rows.some(stale));
  if (moved.length === 0) return index;
  return {
    ...index,
    ...Object.fromEntries(moved.map(([projectPath, rows]) => [projectPath, rows.map((row) => (stale(row) ? { ...row, lastUsedAt: at } : row))])),
  };
}

export const GONE = 'That session is not in this project any more';
// A rename finds its row in any project, so its refusal names the drawer, not a project.
export const NOT_IN_DRAWER = 'That session is not in the drawer any more';

// The project whose rows hold a conversation, or undefined. Ids are UUIDs, so at most one does, and a
// rename finds its row by the id alone, from the drawer or from the Claude screen.
export function projectOf(index: SessionIndex, id: string): string | undefined {
  return Object.keys(index).find((projectPath) => index[projectPath]?.some((row) => row.id === id));
}

// A rename from the drawer, or the sentence saying why not.
export function renamed(index: SessionIndex, projectPath: string, id: string, label: string): SessionIndex | string {
  const trimmed = label.trim();
  if (trimmed === '') return 'A session needs a name — Escape keeps the one it has';
  // withRow hands the same index back only when it found no row to change.
  const next = withRow(index, projectPath, id, (row) => ({ ...row, label: trimmed }));
  return next === index ? NOT_IN_DRAWER : next;
}

// A row in Memory rather than the Sessions list: removed, and not used since. A resume, or a sweep that
// finds it running, moves lastUsedAt past removedAt, which brings it back with nothing else written.
export function inMemory(row: SessionRecord): boolean {
  return row.removedAt !== undefined && row.removedAt >= row.lastUsedAt;
}

// How long after a use a session may still be running unseen: the sweep that finds a pane's Claude
// runs every half minute, so a session resumed or started just now is in no pane yet.
export const UNSEEN_USE_MS = 60_000;

// A session taken off the Sessions list into Memory, or the sentence saying why not. Whether it runs
// where the last sweep looked is session.remove's to ask first; one used since may be running unseen.
export function removed(index: SessionIndex, id: string, at: number): SessionIndex | string {
  const projectPath = projectOf(index, id);
  if (projectPath === undefined) return NOT_IN_DRAWER;
  const row = index[projectPath]?.find((each) => each.id === id);
  if (row !== undefined && at - row.lastUsedAt < UNSEEN_USE_MS) return `${row.label} ran under a minute ago and may still be running`;
  return withRow(index, projectPath, id, (row) => ({ ...row, removedAt: Math.max(at, row.lastUsedAt) }));
}

// The longest outcome a Memory entry keeps: the file is written whole on every save.
export const OUTCOME_KEPT = 200;

// A worker's last message cut down to its Memory entry: the line the report starts `Outcome:`, else
// its first line, and the pull request its `Pull request:` line names, else the first one it links.
// The report's own line wins: an outcome may link the pull request it rebased onto.
export function reportSummary(text: string): SessionReport {
  const lines = text.split('\n').map((line) => line.replaceAll('**', '').trim()).filter((line) => line !== '');
  const outcomeLine = lines.find((line) => /^outcome:/i.test(line));
  const shown = outcomeLine?.replace(/^outcome:\s*/i, '') ?? lines[0] ?? '';
  const characters = [...shown];
  const outcome = characters.length > OUTCOME_KEPT ? `${characters.slice(0, OUTCOME_KEPT - 1).join('')}…` : shown;
  const pullRequestLine = lines.find((line) => /^pull request:/i.test(line));
  const pullRequest = (pullRequestLine === undefined
    ? /https?:\/\/\S+?\/(?:pull|merge_requests)\/\d+/.exec(text)
    : /https?:\/\/\S+?\/(?:pull|merge_requests)\/\d+|[#!]\d+/.exec(pullRequestLine))?.[0];
  return { outcome, ...(pullRequest !== undefined && { pullRequest }), fromOutcome: outcomeLine !== undefined };
}

// The report landed on the conversation's row, in whichever project holds it. A later turn's reply
// with no `Outcome:` line (CI confirmed, a question answered) never replaces a report that had one,
// and a report naming no pull request keeps the one the row has. The same index back when no
// project holds it, or the row says so already.
export function withReport(index: SessionIndex, id: string, report: SessionReport): SessionIndex {
  const projectPath = projectOf(index, id);
  if (projectPath === undefined) return index;
  const kept = index[projectPath]?.find((each) => each.id === id)?.report;
  if (kept?.fromOutcome === true && report.fromOutcome !== true) return index;
  const pullRequest = report.pullRequest ?? kept?.pullRequest;
  const next: SessionReport = { ...report, ...(pullRequest !== undefined && { pullRequest }) };
  if (kept?.outcome === next.outcome && kept.pullRequest === next.pullRequest && kept.fromOutcome === next.fromOutcome) return index;
  return withRow(index, projectPath, id, (each) => ({ ...each, report: next }));
}

// The `count` most recently used, newest first, and whether older ones are left: of the Sessions list,
// or with `memory`, of the ones removed into Memory.
export function sessionPage(index: SessionIndex, projectPath: string, count: number, memory = false): SessionPage {
  const rows = (index[projectPath] ?? []).filter((row) => inMemory(row) === memory).sort((one, other) => other.lastUsedAt - one.lastUsedAt);
  return { rows: rows.slice(0, count), more: rows.length > count };
}

// Why a conversation cannot be resumed, or null: `runningIn` names where it runs now. A resume of one
// still running would put two Claudes on one conversation, each writing its own turns into it. The
// drawer and the Claude screen's /resume both ask; a conversation the index has no row for has no label.
export function stillRunning(label: string | undefined, runningIn: string | null): string | null {
  return runningIn === null ? null : `${label ?? 'That conversation'} is still running in ${runningIn}`;
}

// The session to resume into a new worker, or why not. Whether its folder still holds it is the
// launch's own rule, resumable in claude-resume.ts.
export function resumeChoice(
  record: SessionRecord | undefined,
  folderExists: (directory: string) => boolean,
  runningIn: string | null,
): { record: SessionRecord } | { refused: string } {
  if (record === undefined) return { refused: GONE };
  const running = stillRunning(record.label, runningIn);
  if (running !== null) return { refused: running };
  if (!resumable({ session: record.id, directory: record.directory }, folderExists)) {
    return { refused: `${record.label} ran in ${record.directory}, which is gone` };
  }
  return { record };
}
