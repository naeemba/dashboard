import { isFilledText } from '../actions/input';
import type { KeptValue } from '../records/state';

// The cards a run's result has moved, or a person past a run still on, since the forge was last asked about
// them (board-decision-28). What their pull request did until then was overruled by that move. Kept over a
// restart: a forge that cannot answer can take hours, and the first answer after would move the card back.
export function runMoves(kept: KeptValue) {
  const read = kept.read();
  const cards = new Set<string>(Array.isArray(read) ? read.filter(isFilledText) : []);
  const save = () => kept.write([...cards]);
  return {
    has: (cardId: string): boolean => cards.has(cardId),
    add(cardId: string): void {
      cards.add(cardId);
      save();
    },
    // The forge has answered about a card that was here before it was asked.
    answered(cardId: string): void {
      if (cards.delete(cardId)) save();
    },
  };
}
