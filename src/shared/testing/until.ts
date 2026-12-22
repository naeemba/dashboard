import { vi } from 'vitest';

// Waits for what a test is waiting on to have happened, instead of sleeping a guess at how long it
// takes. A sleep of 50 ms, or 300 ms past a 2 s timer, is a bet on the machine's load, and at a load
// of 100 the bet loses and the test fails alone of nothing. This waits as long as the test may run:
// the only clock left is the test's own timeout, which says it hung, not that it was slow.
export const until = (condition: () => boolean): Promise<true> =>
  vi.waitUntil(condition, { timeout: 60_000, interval: 10 });

// For a test that something does not happen, which has no event to wait on: it watches the condition
// for the window and fails the moment it turns true. Load only shortens what it sees, so it can pass
// on a slow machine but never fail on one; a check that holds at a known point is still the better test.
export async function neverWithin(milliseconds: number, condition: () => boolean): Promise<void> {
  const happened = await vi.waitUntil(condition, { timeout: milliseconds, interval: 10 }).then(() => true, () => false);
  if (happened || condition()) throw new Error(`It happened within ${milliseconds} ms`);
}

// One turn of the event loop: every promise already settled has run its callbacks. For code under
// test that only chains promises, with no timer or I/O of its own, this is exact, not a bet on load.
export const nextTurn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
