import { timeOf } from '../../shared/app/age';
import type { Board } from '../../shared/board/board';

// Which cards were touched last across every open project, read off the same Board the board view
// draws. A project's own counts are fleet-row.ts's.

export type ActivityEntry = {
  project: string;
  title: string;
  column: string;
  // When the card last changed, as an ISO string: a move stamps it, and so does an edit.
  at: string;
  id: string;
};

// How many cards the activity list holds. Enough to cover a working day across a handful of projects,
// few enough that it ends before the screen does.
const ACTIVITY_LIMIT = 12;

// The cards touched most recently across every board handed in, newest first. A card with no
// `updatedAt` is left off: it was written before the field existed, and placing it anywhere on a
// newest-first list would be a guess dressed as a fact.
// Subtasks are included: moving one to Done is as much something that happened as moving its parent.
export function recentActivity(
  boards: readonly { project: string; board: Board }[],
  limit: number = ACTIVITY_LIMIT,
): ActivityEntry[] {
  // Each stamp parsed once, rather than again on every comparison the sort makes.
  const entries = boards.flatMap(({ project, board }) => board.columns.flatMap((column) => (
    column.cards.flatMap((card) => {
      const time = timeOf(card.updatedAt);
      if (time === undefined) return [];
      return [{ time, entry: { project, title: card.title, column: column.name, at: card.updatedAt!, id: card.id } }];
    })
  )));
  return entries
    .sort((first, second) => second.time - first.time)
    .slice(0, limit)
    .map(({ entry }) => entry);
}
