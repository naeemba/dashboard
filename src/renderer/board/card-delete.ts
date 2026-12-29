import { cancelledColumnIndex, cardAt, descendantsOf, type Board, type Card, type Selection } from '../../shared/board/board';
import { keyboardMoveRefusal } from './done-lock';

// What the delete key does to the selected card. A card that will not be done is kept, so the key
// moves it to the cancelled column; only a card already in one is deleted for good, after the confirm
// (board-decision-4). Null when nothing is selected. A board with no cancelled column deletes rather
// than doing nothing. A finished card is deleted after the confirm rather than cancelled: its lock
// (board-decision-3) keeps a key from moving it, and the confirm keeps a stray `d` from doing anything
// unasked, so deleting it stays reachable by key.
export type DeleteKeyOutcome = { kind: 'cancel'; column: number } | { kind: 'delete' } | null;

export function deleteKeyOutcome(board: Board, selection: Selection): DeleteKeyOutcome {
  if (!cardAt(board, selection)) return null;
  if (keyboardMoveRefusal(board, selection) !== null) return { kind: 'delete' };
  const cancelled = cancelledColumnIndex(board);
  if (cancelled === -1 || board.columns[selection.column].type === 'cancelled') return { kind: 'delete' };
  return { kind: 'cancel', column: cancelled };
}

// The count is descendants, not direct children, because that is how many cards vanish, and most of them
// are in columns you are not looking at.
export function deleteQuestion(board: Board, card: Card): string {
  const family = descendantsOf(board, card.id).length;
  return family === 0 ? `Delete "${card.title}"?` : `Delete "${card.title}" and its ${family} subtask${family === 1 ? '' : 's'}?`;
}
