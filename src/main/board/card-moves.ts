import type { Board } from '../../shared/board/board';
import type { ColumnType } from '../../shared/board/column-type';

export type CardMove = { card: string; title: string; from: string; to: string; toType: ColumnType };

// Which cards changed column between two reads of one board. Only moves: a reorder inside a column is
// noise, and a card added or deleted is on the board itself to see.
export function cardMoves(before: Board, after: Board): CardMove[] {
  const columnOf = new Map<string, string>();
  for (const column of before.columns) for (const card of column.cards) columnOf.set(card.id, column.name);
  const moves: CardMove[] = [];
  for (const column of after.columns) {
    for (const card of column.cards) {
      const from = columnOf.get(card.id);
      if (from !== undefined && from !== column.name) moves.push({ card: card.id, title: card.title, from, to: column.name, toType: column.type });
    }
  }
  return moves;
}

// A move as the log and the board's commits say it.
export const moveText = (move: CardMove): string => `"${move.title}" ${move.from} → ${move.to}`;
