// What the board shows of a column's run (board-decision-23) that ended and left its card in the column, that
// waits for the person before it starts (board-decision-24), or whose agent asks the person (board-decision-25).

// The results that end a run. A question leaves its agent waiting for the answer (board-decision-25).
export const RUN_VERDICTS = ['pass', 'fail'] as const;
export type RunVerdict = (typeof RUN_VERDICTS)[number];
export const RUN_RESULTS = [...RUN_VERDICTS, 'question'] as const;
export type RunResult = (typeof RUN_RESULTS)[number];

export function isRunVerdict(value: unknown): value is RunVerdict {
  return RUN_VERDICTS.some((verdict) => verdict === value);
}

export function isRunResult(value: unknown): value is RunResult {
  return RUN_RESULTS.some((result) => result === value);
}

export const RUN_ENDS = ['passed', 'failed', 'no result', 'not started'] as const;
export type RunEnd = (typeof RUN_ENDS)[number];

// `instruction to read`: nobody at this computer has seen the text yet. `start by hand`: an agent in the
// sandbox worked on the branch, and no agent can be held there now. The last two are board-decision-25's.
export const RUN_WAITS = ['instruction to read', 'start by hand', 'failed twice', 'too many runs'] as const;
export type RunWait = (typeof RUN_WAITS)[number];

export function isRunWait(value: unknown): value is RunWait {
  return RUN_WAITS.some((wait) => wait === value);
}

// `since` is when it ended or began to wait, in milliseconds. `question` is of a run still on, whose agent
// waits for the person's answer.
export type RunMark = { column: string; ended: RunEnd | RunWait | 'question'; reason: string; since: number };
// By the card's id.
export type RunMarks = Record<string, RunMark>;

// A run that has not ended and asks nothing: its agent at work or starting, or the start waiting in the queue
// for a place, or held there for another reason. Shown on the card, and in nothing that needs the person.
export type RunProgress = { column: string; stage: 'queued' | 'held' | 'starting' | 'working'; reason: string };
// What the board shows of its cards' runs, each by the card's id.
export type RunsShown = { runs: RunMarks; underWay: Record<string, RunProgress> };

const SAID: Record<RunMark['ended'], string> = {
  passed: 'passed, and moves nowhere from here',
  failed: 'failed, and moves nowhere from here',
  'no result': 'ended without a result',
  'not started': 'did not start',
  'instruction to read': 'waits for you to read its instruction',
  'start by hand': 'waits for you to start it',
  question: 'asks you',
  'failed twice': 'failed twice, and waits for you',
  'too many runs': 'waits for you before it runs again',
};

export function runProgressText({ column, stage, reason }: RunProgress): string {
  if (stage === 'queued') return `${column} waits for a place${reason === '' ? '' : `: ${reason}`}`;
  if (stage === 'held') return `${column} waits: ${reason}`;
  return stage === 'starting' ? `${column} is starting` : `${column} is at work`;
}

export const runMarkText = ({ column, ended, reason }: RunMark): string => `${column} ${SAID[ended]}: ${reason}`;
