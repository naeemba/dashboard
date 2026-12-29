import type { CardMoveAnswer } from '../../shared/app/bridge';
import type { ColumnEntry } from '../../shared/board/column-entry';

// What the board does with main's answer to a move, which comes seconds after the key that made it.

// `entry` is what the screen took the column to start. A refused run is still one to look at: the card can be
// back in a column whose run is queued already, and that one may wait for its instruction to be read. Of what
// started only the first line is said: a queued start's second is the command's hint to main (QUEUED_NEXT in
// queue.ts). A ship says nothing, as it walks the card home.
export function moveOutcome(answer: CardMoveAnswer, entry: ColumnEntry): { said: string; ran: ColumnEntry } {
  if ('refused' in answer) return { said: answer.refused, ran: entry === 'run' ? 'run' : 'nothing' };
  return { said: answer.ran === 'review' || answer.ran === 'run' ? answer.started.split('\n')[0] : '', ran: answer.ran };
}
