import { timeOf } from '../../shared/app/age';
import { isFinishedColumn, PRIORITIES, type Board, type Card, type Selection } from '../../shared/board/board';

// The order the board draws its cards in, one for every column (board-decision-15). Only the drawing
// is sorted: the file keeps the cards in their own order, the one a drag or Shift with an arrow makes,
// so going back to `own` finds it where you left it.
export type BoardSort = 'own' | 'priority' | 'updated' | 'created';

// The order the sort menu lists them in.
export const SORTS: readonly BoardSort[] = ['own', 'priority', 'updated', 'created'];

export const SORT_WORDS: Record<BoardSort, string> = {
  own: 'own order', priority: 'priority', updated: 'last changed', created: 'created',
};

// Newest first; a card with no stamp sorts after every card with one, since its age is unknown.
function newestFirst(stamp: (card: Card) => string | undefined): (first: Card, second: Card) => number {
  return (first, second) => (timeOf(stamp(second)) ?? -Infinity) - (timeOf(stamp(first)) ?? -Infinity);
}

// When a finished card finished, as near as the board in memory knows: the move into Done stamped
// updatedAt, and a card with none falls back to when it was made.
export function finishedStamp(card: Card): string | undefined {
  return card.updatedAt ?? card.createdAt;
}

const COMPARE: Record<Exclude<BoardSort, 'own'>, (first: Card, second: Card) => number> = {
  priority: (first, second) => PRIORITIES.indexOf(first.priority) - PRIORITIES.indexOf(second.priority),
  updated: newestFirst((card) => card.updatedAt),
  created: newestFirst((card) => card.createdAt),
};

// One column's drawn rows in the order the board draws them. Done and Cancelled always put the card
// that finished last on top, whatever the sort: the one you are looking for there is a recent one.
// The sort is stable, so cards that tie keep their own order.
export function sortedRows(board: Board, column: number, rows: readonly number[], sort: BoardSort): number[] {
  const cards = board.columns[column]?.cards ?? [];
  const compare = isFinishedColumn(board, column) ? newestFirst(finishedStamp) : sort === 'own' ? null : COMPARE[sort];
  if (compare === null) return [...rows];
  return [...rows].sort((first, second) => compare(cards[first], cards[second]));
}

// Shift with Up or Down where the drawn order is not the file's: the swap would be written and nothing
// on screen would move. The refusal says why; null lets the move go ahead.
export function sortedMoveRefusal(board: Board, selection: Selection, sort: BoardSort, direction: string): string | null {
  if (direction !== 'up' && direction !== 'down') return null;
  const column = board.columns[selection.column]?.name ?? '';
  if (isFinishedColumn(board, selection.column)) return `${column} shows the newest first, so its order is not yours to change`;
  return sort === 'own' ? null : `Sorted by ${SORT_WORDS[sort]} — S and own order let Shift with Up or Down reorder`;
}

// The sort as kept in the window's storage. Anything it cannot read is own order.
export function sortFromStored(text: string | null): BoardSort {
  return SORTS.find((sort) => sort === text) ?? 'own';
}
