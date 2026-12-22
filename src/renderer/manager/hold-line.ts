import { counted, type HoldKind, type QueueStanding } from '../../shared/workers/worker-roster';

// The status line's parts after the week that say what is stuck: Claude's usage limit holding the
// queue, then how many queued starts a gate holds and which gate. Each is there only while it holds,
// so a line with nothing stuck says nothing about it.

const GATE_WORDS: Record<HoldKind, string> = { restart: 'restart', cap: 'cap', budget: 'budget', limit: 'usage limit' };

// `limit` is main's `usage limit until 4:40pm`, null when it holds nothing. The starts counted are
// the ones the gate holds: an entry waiting on a reason of its own (a card, its project's cap) is not
// held, as budget-hold.ts counts them.
export function holdParts(limit: string | null, standing: QueueStanding): string[] {
  const parts = limit === null ? [] : [limit];
  if (standing.heldBy === null) return parts;
  const held = standing.entries.filter((entry) => entry.waits === null).length;
  return held === 0 ? parts : [...parts, `${counted(held, 'start')} held: ${GATE_WORDS[standing.heldBy]}`];
}
