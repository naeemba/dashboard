import type { CardMoveAnswer } from '../../shared/app/bridge';
import type { ColumnEntry } from '../../shared/board/column-entry';

// What the board does with main's answer to a move, which comes seconds after the key that made it.

// A start's answer as the person reads it: a queued one's second line is the command's hint to main (QUEUED_NEXT
// in queue.ts).
export const startSaid = (output: string): string => output.split('\n')[0];

// `entry` is what the screen took the column to start. A refused run is still one to look at: the card can be
// back in a column whose run is queued already, and that one may wait for its instruction to be read. A ship
// says nothing, as it walks the card home.
export function moveOutcome(answer: CardMoveAnswer, entry: ColumnEntry): { said: string; ran: ColumnEntry } {
  if ('refused' in answer) return { said: answer.refused, ran: entry === 'run' ? 'run' : 'nothing' };
  return { said: answer.ran === 'review' || answer.ran === 'run' ? startSaid(answer.started) : '', ran: answer.ran };
}

// Answers whether no key was pressed since it was called.
export function untouchedSince(keys: EventTarget): () => boolean {
  let isUntouched = true;
  // In the capture phase, or a key that a dialog keeps to itself would not count.
  keys.addEventListener('keydown', () => { isUntouched = false; }, { capture: true, once: true });
  return () => isUntouched;
}

// Whether the instruction a moved card waits on opens without being asked for. Not once a key was pressed since
// the move: the next one is meant for the board, and an Enter would agree to a text nobody read.
export const opensByItself = (at: { isWaiting: boolean; isUntouched: boolean; isEditing: boolean; hasKeyboard: boolean }): boolean =>
  at.isWaiting && at.isUntouched && !at.isEditing && at.hasKeyboard;
