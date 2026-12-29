// What the board shows of a column's run (board-decision-23) that ended and left its card in the column, or
// that waits for the person before it starts (board-decision-24).

export const RUN_RESULTS = ['pass', 'fail'] as const;
export type RunResult = (typeof RUN_RESULTS)[number];

export function isRunResult(value: unknown): value is RunResult {
  return RUN_RESULTS.some((result) => result === value);
}

export const RUN_ENDS = ['passed', 'failed', 'no result', 'not started'] as const;
export type RunEnd = (typeof RUN_ENDS)[number];

// `instruction to read`: nobody at this computer has seen the text yet. `start by hand`: an agent in the
// sandbox worked on the branch, and no agent can be held there now.
export const RUN_WAITS = ['instruction to read', 'start by hand'] as const;
export type RunWait = (typeof RUN_WAITS)[number];

export function isRunWait(value: unknown): value is RunWait {
  return RUN_WAITS.some((wait) => wait === value);
}

// `since` is when it ended or began to wait, in milliseconds.
export type RunMark = { column: string; ended: RunEnd | RunWait; reason: string; since: number };
// By the card's id.
export type RunMarks = Record<string, RunMark>;

const SAID: Record<RunMark['ended'], string> = {
  passed: 'passed, and moves nowhere from here',
  failed: 'failed, and moves nowhere from here',
  'no result': 'ended without a result',
  'not started': 'did not start',
  'instruction to read': 'waits for you to read its instruction',
  'start by hand': 'waits for you to start it',
};

export const runMarkText = ({ column, ended, reason }: RunMark): string => `${column} ${SAID[ended]}: ${reason}`;
