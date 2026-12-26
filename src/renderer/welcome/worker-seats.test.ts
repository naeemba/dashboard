import { expect, it } from 'vitest';
import { limits, seats, seatsText } from './worker-seats';

it('seats the work of three projects under both limits', () => {
  expect(seats(4, 8).map(seatsText)).toEqual(['4 running, 2 waiting', '4 running, 1 waiting', '3 waiting']);
  expect(seats(null, null).map(seatsText)).toEqual(['6 running', '5 running', '3 running']);
});

it('offers a limit a person wrote among the others', () => {
  expect(limits([1, 2, 4], 3).map(({ name }) => name)).toEqual(['1', '2', '3', '4', 'No limit']);
  expect(limits([1, 2], null).map(({ value }) => value)).toEqual([1, 2, null]);
});
