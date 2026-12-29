import type { RunVerdict } from '../../shared/board/column-run';
import type { WorkerStop } from '../workers/worker-stops';
import { STOP_SETTLE_MS } from '../workers/pane-pool';

// What the app does next about a run whose agent has been started (board-decision-23).

// `startedAt` is when its agent was in its pane or last had an answer from the person, `askedAt` when it
// was asked for the result it had stopped without, and `question` one of its own that waits for the
// person's answer.
export type RunSoFar = { startedAt: number; askedAt?: number; question?: object; result?: RunVerdict };

export type RunLook = {
  // Whether an agent is in the run's pane at all.
  hasAgent: boolean;
  // Whether it is in a turn, or paused on work of its own that wakes it.
  isAtWork: boolean;
  // What its hooks last said, undefined while it works.
  stop: WorkerStop | undefined;
  now: number;
};

// `forget` is a run whose result is in and whose agent is gone already.
export type RunStep = 'wait' | 'ask' | 'close' | 'lost' | 'forget';

// How long the question has to start a turn. One that never does, a prompt that could not be sent, must
// not hold the run open for good.
export const ASKED_MS = 60_000;

export function nextStep(run: RunSoFar, { hasAgent, isAtWork, stop, now }: RunLook): RunStep {
  if (!hasAgent) return run.result === undefined ? 'lost' : 'forget';
  const hasStopped = stop?.state === 'done' && stop.since >= run.startedAt;
  // The result was its last step, so nothing the person typed or it left running holds the next run. A turn
  // the person interrupts ends without a stop.
  if (run.result !== undefined) return hasStopped || !isAtWork ? 'close' : 'wait';
  if (!hasStopped || run.question !== undefined) return 'wait';
  // A turn's end settles first, as it does before it frees a slot: the next turn can begin a moment later.
  // A turn the person typed is asked about like any other, or the card would wait and nobody be told.
  if (now - stop.since < STOP_SETTLE_MS || isAtWork) return 'wait';
  if (run.askedAt === undefined) return 'ask';
  return stop.since > run.askedAt || now - run.askedAt >= ASKED_MS ? 'lost' : 'wait';
}
