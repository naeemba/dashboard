import type { Refused } from '../../../shared/app/bridge';
import { action, isRefused, type CardIdPorts } from '../action';
import { isFilledText } from '../input';
import { cardInput, type CardInput } from './card-input';

type CardStopPorts = CardIdPorts & {
  // The run of that column on the card ended, its agent closed (column-runs.ts).
  stop(id: string, column: string): Promise<{ output: string } | Refused>;
};

// A column's run on a card ended without a result, asked for by the person as they move the card
// (board-decision-27). The screen's alone, like card.run. The column is the one they were asked about: the
// card's next run can have begun by the time they answer.
export const cardStop = action<CardStopPorts, CardInput & { column: string }, { output: string }>('card.stop', {
  words: [],
  cardIds: ['id'],
  input(raw) {
    const card = cardInput(raw);
    if (isRefused(card)) return card;
    return isFilledText(raw.column) ? { ...card, column: raw.column } : { refused: 'a stop needs the column whose run it ends' };
  },
  run: (ports, { id, column }) => ports.stop(id, column),
});
