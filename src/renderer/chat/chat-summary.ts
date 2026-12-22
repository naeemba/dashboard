import type { ChatEntry } from '../../shared/chat/chat-transcript';
import { duration } from '../../shared/app/age';
import type { Turn } from './chat-turns';

// The summary view of the Claude screen (chat-decision-23): each turn as what opened it, one row
// folding the work in between, and main's last message in full. The work unfolds in place; the full
// view draws every entry. A question main waits on is the ask box's, over the prompt, never folded.

export type SummaryRow = { kind: 'entry'; entry: ChatEntry } | { kind: 'worked'; turn: Turn; open: boolean };

// What names a turn from one drawing to the next, for whether it is unfolded: what opened it, which
// is never redrawn, or for the turn before anything opened one, its first piece of work.
export function turnKey(turn: Turn): ChatEntry | null {
  return turn.opening[0] ?? turn.work[0] ?? null;
}

// The rows in the screen's order. `drawn` are the entries the screen draws, in order; the worked row
// stands where its turn's first drawn piece of work is, which can be after main's last message when
// main was stopped or is still at work. Folded, the work's own entries are left out.
export function summaryRows(drawn: readonly ChatEntry[], turns: readonly Turn[], open: (turn: Turn) => boolean): SummaryRow[] {
  const holder = new Map(turns.flatMap((turn) => turn.work.map((entry) => [entry, turn] as const)));
  const rows: SummaryRow[] = [];
  const started = new Set<Turn>();
  for (const entry of drawn) {
    const turn = holder.get(entry);
    if (turn && !started.has(turn)) {
      started.add(turn);
      rows.push({ kind: 'worked', turn, open: open(turn) });
    }
    if (!turn || open(turn)) rows.push({ kind: 'entry', entry });
  }
  return rows;
}

const counted = (count: number, noun: string, plural = `${noun}s`): string => `${count} ${count === 1 ? noun : plural}`;

// The worked row's words: how long the turn took, then what its work ran.
export function workedLine(turn: Turn): string {
  const { calls, agents, failed } = turn.counts;
  return [
    turn.milliseconds === null ? 'worked' : `worked ${duration(turn.milliseconds)}`,
    calls > 0 ? counted(calls, 'tool') : counted(turn.work.length, 'step'),
    agents > 0 ? counted(agents, 'agent') : '',
    failed > 0 ? `${failed} failed` : '',
  ].filter(Boolean).join(' · ');
}
