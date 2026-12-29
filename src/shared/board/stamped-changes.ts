import type { Board, Card } from './board';
import { cardsById, newer, same } from './board-merge';

// `board` with a new date on every card it changes from `before` without one. An undo puts a card back as
// it was, date and all, and in a checkout the git sync cannot move that card is the very one at HEAD: the
// sync takes it for git's doing (editsBase) and leaves origin with the change you undid.
export function stampedChanges(before: Board, board: Board, now: string): Board {
  const were = cardsById(before);
  const stamped = (card: Card, column: string): Card => {
    const was = were.get(card.id);
    const isChanged = was !== undefined && (was.column !== column || !same(was.card, card));
    return isChanged && !newer(card, was.card) ? { ...card, updatedAt: now } : card;
  };
  return { ...board, columns: board.columns.map((column) => ({ ...column, cards: column.cards.map((card) => stamped(card, column.name)) })) };
}
