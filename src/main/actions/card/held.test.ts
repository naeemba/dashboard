import { expect, it } from 'vitest';
import { board } from '../../../shared/board/test-board';
import { bind } from '../action';
import { cardHeld } from './held';

it('answers why a run holds the card, and nothing for a card none holds', async () => {
  const { call } = bind(cardHeld, { board: () => board(['card', 'other']), holdsFromCommand: (id) => (id === 'card' ? 'the run of QA is not over' : null) });
  await expect(call({ projectPath: '/work/api', id: 'card' })).resolves.toEqual({ output: 'the run of QA is not over' });
  await expect(call({ projectPath: '/work/api', id: 'other' })).resolves.toEqual({ output: '' });
});
