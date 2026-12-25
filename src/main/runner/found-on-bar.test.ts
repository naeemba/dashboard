import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { foundOnBar } from './found-on-bar';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it('says what is found together in one message, and what comes later in another', () => {
  const said: string[] = [];
  const found = foundOnBar((message) => said.push(message));
  ['A link was swapped', 'A hook changed', 'A link was planted'].forEach(found);
  vi.runAllTimers();
  found('A hook changed');
  vi.runAllTimers();
  expect(said).toEqual(['A link was swapped, and 2 more. The log says more', 'A hook changed. The log says more']);
});
