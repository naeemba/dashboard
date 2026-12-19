// A merge GitHub refused because the base branch moved between its last look at the pull request and
// the merge: another land merged, or a board write committed. The land starts over, as for a moved head,
// rather than stopping (command-decision-18).

import type { ProgramAnswer } from './gh-answer';

// How many times one land starts over after the base moved, and how long it waits first each time,
// so GitHub has worked out the pull request against the new base.
export const BASE_MOVED_TRIES = 3;
export const BASE_MOVED_WAIT_MS = 10_000;

export const baseMoved = (merged: ProgramAnswer) => !merged.ok && merged.output.includes('Base branch was modified');
