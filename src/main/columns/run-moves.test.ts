import { expect, it } from 'vitest';
import { keptInMemory } from '../testing/kept-state';
import { runMoves } from './run-moves';

it('knows after a restart which cards a run moved, until the forge has answered about them', () => {
  const kept = keptInMemory();
  runMoves(kept).add('card');
  const restarted = runMoves(kept);
  expect(restarted.has('card')).toBe(true);
  restarted.answered('card');
  expect(runMoves(kept).has('card')).toBe(false);
});
