import { needKey, type Need } from './needs-you';

// The snooze key on a Needs you row (manager-decision-4): the row is hidden until its state changes or
// an hour passes, whichever comes first. A need's state is its `since`: a pane printing moves it, and
// so does a new question, a pull request's checks failing again after they ran, a stall starting again
// and a card being changed.

export const SNOOZE_MS = 60 * 60_000;

// `since` is the need's own when it was snoozed. Null is one read back after a restart: every clock a
// `since` is read off starts again with the app, so the first one this run sees becomes the one a
// change is measured from, or every snoozed pull request would wake on every restart.
export type Snooze = { since: number | null; until: number };
export type Snoozes = Readonly<Record<string, Snooze>>;

export function withSnoozed(snoozes: Snoozes, need: Need, now: number): Snoozes {
  return { ...snoozes, [needKey(need)]: { since: need.since, until: now + SNOOZE_MS } };
}

// The needs to show, how many are hidden, and the snoozes to keep. A snooze whose need is not on the
// list now is kept until its hour is up: the boards and pull requests are read after the app starts,
// and dropping it then would wake everything a restart was meant to keep asleep.
export function applySnoozes(
  snoozes: Snoozes, needs: readonly Need[], now: number,
): { shown: Need[]; hidden: number; snoozes: Snoozes } {
  const kept: Record<string, Snooze> = {};
  for (const [key, snooze] of Object.entries(snoozes)) if (now < snooze.until) kept[key] = snooze;
  const shown = needs.filter((need) => {
    const key = needKey(need);
    const snooze = kept[key];
    if (snooze === undefined) return true;
    if (snooze.since === null) kept[key] = { since: need.since, until: snooze.until };
    else if (snooze.since !== need.since) {
      delete kept[key];
      return true;
    }
    return false;
  });
  return { shown, hidden: needs.length - shown.length, snoozes: kept };
}

// What is written to disk: only when each wakes, since a `since` means nothing after a restart.
export function storedSnoozes(snoozes: Snoozes): string {
  return JSON.stringify(Object.fromEntries(Object.entries(snoozes).map(([key, { until }]) => [key, until])));
}

// A file that is not this shape, or an entry that is not a time, is no snooze rather than an error.
export function parseSnoozes(stored: string | null): Snoozes {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stored ?? '{}');
  }
  catch {
    return {};
  }
  if (typeof parsed !== 'object' || parsed === null) return {};
  return Object.fromEntries(Object.entries(parsed).flatMap(([key, until]) => (
    typeof until === 'number' ? [[key, { since: null, until }]] : []
  )));
}
