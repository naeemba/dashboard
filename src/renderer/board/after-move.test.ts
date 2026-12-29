import { expect, it } from 'vitest';
import { moveOutcome, opensByItself, untouchedSince } from './after-move';

it('says what a move started, and looks at the run of a card whose second start was refused', () => {
  expect(moveOutcome({ output: '', ran: 'run', started: 'queued q1, 1st\nits main is told' }, 'run')).toEqual({ said: 'queued q1, 1st', ran: 'run' });
  expect(moveOutcome({ output: '', ran: 'ship', started: 'shipped' }, 'ship')).toEqual({ said: '', ran: 'ship' });
  expect(moveOutcome({ refused: 'already queued as q1' }, 'run')).toEqual({ said: 'already queued as q1', ran: 'run' });
  expect(moveOutcome({ refused: 'already shipped' }, 'ship')).toEqual({ said: 'already shipped', ran: 'nothing' });
});

it('opens an instruction by itself only while no key was pressed since the move', () => {
  const keys = new EventTarget();
  const isUntouched = untouchedSince(keys);
  const at = { isWaiting: true, isEditing: false, hasKeyboard: true };
  expect(opensByItself({ ...at, isUntouched: isUntouched() })).toBe(true);
  keys.dispatchEvent(new Event('keydown'));
  expect(opensByItself({ ...at, isUntouched: isUntouched() })).toBe(false);
  for (const over of [{ isWaiting: false }, { isEditing: true }, { hasKeyboard: false }]) expect(opensByItself({ ...at, isUntouched: true, ...over })).toBe(false);
});
