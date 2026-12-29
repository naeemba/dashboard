import { timeOf } from '../../shared/app/age';
import { isFinishedColumn, PRIORITIES, type Board, type Card } from '../../shared/board/board';

// The order the board draws its cards in, one for every column (board-decision-15). Only the drawing
// is sorted: the file keeps the cards in their own order, the one a drag or Shift with an arrow makes,
// so going back to `own` finds it where you left it.
export type BoardSort = 'own' | 'priority' | 'updated' | 'created';

export const SORTS: readonly BoardSort[] = ['own', 'priority', 'updated', 'created'];

export const SORT_WORDS: Record<BoardSort, string> = {
  own: 'own order', priority: 'priority', updated: 'last changed', created: 'created',
};

// When a finished card finished, as near as the board in memory knows: the move into Done stamped
// updatedAt, and a card with none falls back to when it was made.
export function finishedStamp(card: Card): string | undefined {
  return card.updatedAt ?? card.createdAt;
}

const STAMPS: Record<'updated' | 'created', (card: Card) => string | undefined> = {
  updated: (card) => card.updatedAt,
  created: (card) => card.createdAt,
};

// One column's drawn rows in the order the board draws them. A finished or cancelled column always
// puts the card that finished last on top, whatever the sort: the one you are looking for there is a
// recent one. The sort is stable, so cards that tie keep their own order, and a card with no date
// goes last.
export function sortedRows(board: Board, column: number, rows: readonly number[], sort: BoardSort): number[] {
  const cards = board.columns[column]?.cards ?? [];
  const stamp = isFinishedColumn(board, column) ? finishedStamp : sort === 'updated' || sort === 'created' ? STAMPS[sort] : null;
  if (stamp === null) {
    if (sort === 'own') return [...rows];
    const rank = (row: number) => PRIORITIES.indexOf(cards[row].priority);
    return [...rows].sort((first, second) => rank(first) - rank(second));
  }
  // Each date read once rather than at every comparison: Done holds hundreds under a filter.
  const times = new Map(rows.map((row) => [row, timeOf(stamp(cards[row])) ?? -Infinity]));
  const time = (row: number) => times.get(row) ?? -Infinity;
  return [...rows].sort((first, second) => time(second) - time(first) || 0);
}

// A reorder within a column whose drawn order is not the file's: Shift with Up or Down and a drag
// within the column both ask, since the new order would be written and nothing on screen would move.
// The refusal says why; null lets the reorder go ahead.
export function sortedReorderRefusal(board: Board, column: number, sort: BoardSort): string | null {
  const name = board.columns[column]?.name ?? '';
  if (isFinishedColumn(board, column)) return `${name} shows the newest first, so its order is not yours to change`;
  return sort === 'own' ? null : `Sorted by ${SORT_WORDS[sort]} — S and own order let you reorder a column`;
}

// The sort as kept in the window's storage. Anything it cannot read is own order.
export function sortFromStored(text: string | null): BoardSort {
  return SORTS.find((sort) => sort === text) ?? 'own';
}
