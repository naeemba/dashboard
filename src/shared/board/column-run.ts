// What the board shows of a column's run (board-decision-23) that ended and left its card in the column.

export const RUN_RESULTS = ['pass', 'fail'] as const;
export type RunResult = (typeof RUN_RESULTS)[number];

export function isRunResult(value: unknown): value is RunResult {
  return RUN_RESULTS.some((result) => result === value);
}

export const RUN_ENDS = ['passed', 'failed', 'no result', 'not started'] as const;
export type RunEnd = (typeof RUN_ENDS)[number];

// `since` is when it ended, in milliseconds.
export type RunMark = { column: string; ended: RunEnd; reason: string; since: number };
// By the card's id.
export type RunMarks = Record<string, RunMark>;

const SAID: Record<RunEnd, string> = {
  passed: 'passed, and moves nowhere from here',
  failed: 'failed, and moves nowhere from here',
  'no result': 'ended without a result',
  'not started': 'did not start',
};

export const runMarkText = ({ column, ended, reason }: RunMark): string => `${column} ${SAID[ended]}: ${reason}`;
