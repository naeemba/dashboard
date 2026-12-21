import { isRecord } from '../../shared/app/is-record';
import type { Need } from '../../shared/manager/needs-you';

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

// By the project's path rather than its slot: closing a project moves every later one down a slot at
// the next launch, and a snooze read back under a slot would hide another project's need.
function snoozeKey(need: Need): string {
  const { target } = need;
  const id = target.kind === 'pane' ? `${target.index}` : target.cardId;
  return `${target.kind}:${need.kind}:${need.projectPath}:${id}`;
}

export function withSnoozed(snoozes: Snoozes, need: Need, now: number): Snoozes {
  return { ...snoozes, [snoozeKey(need)]: { since: need.since, until: now + SNOOZE_MS } };
}

// The needs to show and the snoozes to keep. A snooze whose need is not on the
// list now is kept until its hour is up: the boards and pull requests are read after the app starts,
// and dropping it then would wake everything a restart was meant to keep asleep.
export function applySnoozes(
  snoozes: Snoozes, needs: readonly Need[], now: number,
): { shown: Need[]; snoozes: Snoozes } {
  const kept: Record<string, Snooze> = {};
  for (const [key, snooze] of Object.entries(snoozes)) if (now < snooze.until) kept[key] = snooze;
  const shown: Need[] = [];
  for (const need of needs) {
    const key = snoozeKey(need);
    const snooze = kept[key];
    if (snooze?.since === null) kept[key] = { since: need.since, until: snooze.until };
    else if (snooze?.since === need.since) continue;
    else {
      delete kept[key];
      shown.push(need);
    }
  }
  return { shown, snoozes: kept };
}

// What is kept across a restart: only when each wakes, since a `since` means nothing after one. A pane
// snooze is left out: the pane is a new process after a restart, and its index another pane's.
export function storedSnoozes(snoozes: Snoozes): string {
  return JSON.stringify(Object.fromEntries(Object.entries(snoozes).flatMap(([key, { until }]) => (
    key.startsWith('pane:') ? [] : [[key, until]]
  ))));
}

// A stored value that is not this shape, or an entry that is not a time, is no snooze rather than an error.
export function parseSnoozes(stored: string | null): Snoozes {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stored ?? '{}');
  }
  catch {
    return {};
  }
  if (!isRecord(parsed)) return {};
  return Object.fromEntries(Object.entries(parsed).flatMap(([key, until]) => (
    typeof until === 'number' ? [[key, { since: null, until }]] : []
  )));
}
