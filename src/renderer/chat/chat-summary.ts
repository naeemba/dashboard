import type { ChatEntry } from '../../shared/chat/chat-transcript';
import { duration } from '../../shared/app/age';
import { gatheredNotices, type NoticeEntry, type Turn } from './chat-turns';
import { clampIndex } from '../../shared/app/clamp-index';

// The summary view of the Claude screen (chat-decision-23): each turn as what opened it, one row
// folding the work in between, and main's last message in full. The work unfolds in place; the full
// view draws every entry. A question main waits on is the ask box's, over the prompt, never folded.

// `work` marks an entry of an unfolded turn's work, which the view draws inside the turn's box, and
// `end` is that box's last row, after the turn's last drawn piece of work, folding it from the bottom.
export type SummaryRow = { kind: 'entry'; entry: ChatEntry; work: boolean }
  | { kind: 'worked'; turn: Turn; open: boolean }
  | { kind: 'end'; turn: Turn }
  | { kind: 'notices'; notices: NoticeEntry[]; open: boolean };

// The key of the turn before anything opened one; a conversation has at most one. Not its first piece
// of work: a tool call is replaced when its result lands, which would fold the turn shut again.
export const OPENING_LESS: ChatEntry = { kind: 'notice', text: '' };

// What names a turn from one drawing to the next, for whether it is unfolded: what opened it, which
// is never redrawn.
export function turnKey(turn: Turn): ChatEntry {
  return turn.opening[0] ?? OPENING_LESS;
}

// The rows in the screen's order. `drawn` are the entries the screen draws, in order; the worked row
// stands where its turn's first drawn piece of work is, which can be after main's last message when
// main was stopped or is still at work, and the notices that opened a turn together (gatheredNotices)
// share one row where the first of them is. Folded, the entries under a row are left out. A run of
// notices is named by its first, which is never redrawn.
export function summaryRows(
  drawn: readonly ChatEntry[],
  turns: readonly Turn[],
  open: (turn: Turn) => boolean,
  noticesOpen: (first: ChatEntry) => boolean,
): SummaryRow[] {
  const holder = new Map(turns.flatMap((turn) => turn.work.map((entry) => [entry, turn] as const)));
  const lastWork = new Map<Turn, ChatEntry>();
  for (const entry of drawn) {
    const turn = holder.get(entry);
    if (turn) lastWork.set(turn, entry);
  }
  const runs = turns.flatMap((turn) => gatheredNotices(turn.opening));
  const gathered = new Map<ChatEntry, NoticeEntry[]>(runs.flatMap((notices) => notices.map((entry) => [entry, notices] as const)));
  const rows: SummaryRow[] = [];
  const started = new Set<Turn | NoticeEntry[]>();
  for (const entry of drawn) {
    const turn = holder.get(entry);
    const notices = gathered.get(entry);
    if (turn && !started.has(turn)) {
      started.add(turn);
      rows.push({ kind: 'worked', turn, open: open(turn) });
    }
    if (notices && !started.has(notices)) {
      started.add(notices);
      rows.push({ kind: 'notices', notices, open: noticesOpen(notices[0]) });
    }
    const unfolded = turn !== undefined && open(turn);
    if ((!turn || unfolded) && (!notices || noticesOpen(notices[0]))) rows.push({ kind: 'entry', entry, work: unfolded });
    if (unfolded && lastWork.get(turn) === entry) rows.push({ kind: 'end', turn });
  }
  return rows;
}

const counted = (count: number, noun: string): string => `${count} ${count === 1 ? noun : `${noun}s`}`;

// The worked row's words: how long the turn took, then what its work ran. `running` is how long a turn
// still under way has run, null for one that ended.
export function workedLine(turn: Turn, running: number | null = null): string {
  const { calls, agents, failed } = turn.counts;
  const took = running ?? turn.milliseconds;
  return [
    `${running === null ? 'worked' : 'working'}${took === null ? '' : ` ${duration(took)}`}`,
    calls > 0 ? counted(calls, 'tool') : counted(turn.work.length, 'step'),
    agents > 0 ? counted(agents, 'agent') : '',
    failed > 0 ? `${failed} failed` : '',
  ].filter(Boolean).join(' · ');
}

// The heading of a row of notices that came together; each notice's own line is noticeLine's.
export function noticesLine(notices: readonly ChatEntry[]): string {
  return `${counted(notices.length, 'notice')} arrived together`;
}

// Where the selection walks to among `count` rows from row `at`, -1 for none or a row off the screen:
// up from there goes to the last row, down stays on none.
export function walkTo(count: number, at: number, step: number): number | null {
  if (at !== -1) return clampIndex(at + step, count - 1);
  return step < 0 && count > 0 ? count - 1 : null;
}

// What stands for `selected` once the rows on screen change: itself while shown, else its stand-in (a
// folded entry's worked row, a worked row's first drawn work), else nothing.
export function standingFor<Row>(selected: Row | null, shown: readonly Row[], standIns: ReadonlyMap<Row, Row>): Row | null {
  if (selected === null || shown.includes(selected)) return selected;
  return standIns.get(selected) ?? null;
}
