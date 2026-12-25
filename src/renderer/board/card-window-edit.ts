import { isTitle, renameCard, selectionOf, setNotes, type Board, type Change } from '../../shared/board/board';
import type { Refused } from '../../shared/app/bridge';
import type { KeyInput } from '../../shared/keys/binding';
import { caselessKey, isModified } from '../keys/shortcuts';

// The boxes a card's window opens in place: what ends one, and what it leaves on the card
// (board-decision-17). Unlike the board's own boxes, Escape here cancels.
export type WindowField = 'title' | 'notes';

// What a key does to the open box: null is a key the box keeps, plain Enter in a description among them.
export function windowEditKey(field: WindowField, input: KeyInput): 'save' | 'cancel' | null {
  const key = caselessKey(input.key);
  if (!isModified(input)) {
    if (key === 'Escape') return 'cancel';
    return key === 'Enter' && field === 'title' ? 'save' : null;
  }
  // A title is one line: a new line put in its box would only be dropped on saving.
  if (field === 'title' && key === 'Enter' && input.shiftKey && !input.ctrlKey && !input.metaKey && !input.altKey) return 'save';
  const command = (input.ctrlKey || input.metaKey) && !input.shiftKey && !input.altKey;
  return command && key === 'Enter' ? 'save' : null;
}

// What saving the box does to the board as it is now: the same board when nothing was typed. `opened`
// is the text the box came up with, and not the card's text now: an agent can write the description
// while its box is open, and leaving a box you typed nothing in must not put the old text back.
//
// A blank title is refused rather than dropping the card, as the board's box does: here a click beside
// the box saves, and a click must not delete a card.
export function windowEditChange(board: Board, id: string, field: WindowField, opened: string, typed: string): Change | Refused | null {
  const at = selectionOf(board, id);
  if (at === null || typed.trim() === opened.trim()) return null;
  if (field === 'notes') return setNotes(board, at, typed);
  if (!isTitle(typed)) return { refused: `"${opened}" keeps its title: a title cannot be blank` };
  // A title is one line, and its box takes a pasted newline.
  return renameCard(board, at, typed.trim().replace(/\s*[\r\n]+\s*/g, ' '));
}
