import { action, type CardIdPorts } from '../action';
import { cardInput, type CardInput } from './card-input';
import type { CardMovePorts } from './move';

// Why no command moves the card now, or nothing. Asked by a `board move` that edits the files itself, before it
// writes: card.move asks the same for the moves the app makes. An answer rather than a refusal, so that the
// command can tell it from an app that is closed or does not know the question, and goes on past those.
export const cardHeld = action<CardIdPorts & Pick<CardMovePorts, 'holdsFromCommand'>, CardInput, { output: string }>('card.held', {
  words: ['id'],
  cardIds: ['id'],
  onlyAsks: true,
  input: cardInput,
  run: async (ports, { id }) => ({ output: ports.holdsFromCommand(id) ?? '' }),
});
