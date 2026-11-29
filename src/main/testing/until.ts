import { vi } from 'vitest';

// Waits for what a test is waiting on to have happened, instead of sleeping a guess at how long it
// takes. A sleep of 50 ms, or 300 ms past a 2 s timer, is a bet on the machine's load, and at a load
// of 100 the bet loses and the test fails alone of nothing. This waits as long as the test may run:
// the only clock left is the test's own timeout, which says it hung, not that it was slow.
export const until = (condition: () => boolean): Promise<true> =>
  vi.waitUntil(condition, { timeout: 60_000, interval: 10 });
