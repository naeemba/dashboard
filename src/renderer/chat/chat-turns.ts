import { startsTurn, type ChatEntry } from '../../shared/chat/chat-transcript';
import type { PermissionAsk } from '../../shared/chat/chat-elicitation';
import { isDoneReport } from '../../shared/workers/done-report';
import { isHeldNotices } from '../../shared/chat/held-notices';
import { failedEnding } from '../../shared/jobs/job-result';

// The Claude screen's conversation split into turns, for the summary view: what opened each turn, the
// work in between counted rather than drawn, and main's last message. Then each question or permission
// main waits on, an item of its own, so a summary never folds away what needs an answer.

type TextEntry = Extract<ChatEntry, { kind: 'text' }>;
export type NoticeEntry = Extract<ChatEntry, { kind: 'notice' }>;

// `calls` is every tool call of the turn's work; the rest are among them: a Bash command, a subagent,
// and a call that failed or whose job failed as its card marks it.
export type TurnCounts = { calls: number; commands: number; agents: number; failed: number };

export type Turn = {
  kind: 'turn';
  // The prompt, or the notices that woke main, with nothing of main's between them. Empty for what a
  // conversation holds before anything opened a turn.
  opening: ChatEntry[];
  // Everything after the opening but the last message and the ending, for the view to fold and unfold.
  work: ChatEntry[];
  // The notices the turn ends on, after all of main's work: the session ended, a limit hit, a result's
  // error, Stopped. Never folded, or a cut-off turn would read as one that finished. Kept out of `work`
  // so the view draws them as entries; the view never reads this field, so drawing it too would draw
  // them twice.
  ending: ChatEntry[];
  // Null when main wrote nothing yet, or was stopped before it did. Kept out of `work` like `ending`, and
  // likewise not read by the view.
  last: TextEntry | null;
  counts: TurnCounts;
  // From the turn's first stamped entry to its last; null with fewer than two. Tool calls and events
  // carry no time.
  milliseconds: number | null;
};

export type TurnItem = Turn | { kind: 'ask'; ask: PermissionAsk };

// A worker's notice and the app's held block reach the session as a message of their own, so they
// wake main as a prompt does, though the screen draws them as notices.
function opensTurn(entry: ChatEntry): boolean {
  return startsTurn(entry) || (entry.kind === 'notice' && (isHeldNotices(entry.text) || isDoneReport(entry.text)));
}

const AGENT_TOOLS = new Set(['Agent', 'Task']);

function failed(entry: Extract<ChatEntry, { kind: 'tool' }>): boolean {
  if (entry.result?.isError) return true;
  return entry.job !== undefined && failedEnding(entry.job.ended);
}

function counted(work: readonly ChatEntry[]): TurnCounts {
  const counts: TurnCounts = { calls: 0, commands: 0, agents: 0, failed: 0 };
  for (const entry of work) {
    if (entry.kind !== 'tool') continue;
    counts.calls++;
    if (entry.name === 'Bash') counts.commands++;
    if (AGENT_TOOLS.has(entry.name)) counts.agents++;
    if (failed(entry)) counts.failed++;
  }
  return counts;
}

const stamped = (entry: ChatEntry): entry is Extract<ChatEntry, { kind: 'user' | 'text' | 'notice' }> =>
  (entry.kind === 'user' || entry.kind === 'text' || entry.kind === 'notice') && entry.at !== undefined;

function turn(opening: ChatEntry[], rest: ChatEntry[]): Turn {
  const last = rest.findLast((entry): entry is TextEntry => entry.kind === 'text') ?? null;
  const workEnd = rest.findLastIndex((entry) => entry.kind !== 'notice') + 1;
  const work = rest.slice(0, workEnd).filter((entry) => entry !== last);
  const all = [...opening, ...rest];
  const first = all.find(stamped);
  const end = all.findLast(stamped);
  const milliseconds = first === end || first?.at === undefined || end?.at === undefined ? null : end.at - first.at;
  return { kind: 'turn', opening, work, ending: rest.slice(workEnd), last, counts: counted(work), milliseconds };
}

export function turnsOf(entries: readonly ChatEntry[], asks: readonly PermissionAsk[]): TurnItem[] {
  const groups: { opening: ChatEntry[]; rest: ChatEntry[] }[] = [];
  for (const entry of entries) {
    const current = groups.at(-1);
    if (!opensTurn(entry)) {
      if (current) current.rest.push(entry);
      else groups.push({ opening: [], rest: [entry] });
    } else if (current && current.rest.length === 0) current.opening.push(entry);
    else groups.push({ opening: [entry], rest: [] });
  }
  return [...groups.map(({ opening, rest }) => turn(opening, rest)), ...asks.map((ask) => ({ kind: 'ask' as const, ask }))];
}

// The notices an opening gathered, each run of two or more with nothing between them: worker reports and
// the app's held block that reached main together, which the summary view folds to one row. A prompt
// between two notices splits them, since what you typed is never folded.
export function gatheredNotices(opening: readonly ChatEntry[]): NoticeEntry[][] {
  const runs: NoticeEntry[][] = [];
  let run: NoticeEntry[] = [];
  for (let at = 0; at <= opening.length; at++) {
    const entry = opening.at(at);
    if (entry?.kind === 'notice') {
      run.push(entry);
      continue;
    }
    if (run.length > 1) runs.push(run);
    run = [];
  }
  return runs;
}
