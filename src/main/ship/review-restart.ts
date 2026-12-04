import type { LoopProgress } from './review-finished';

// A review whose agent ended at work, killed for memory or crashed, before its loop posted `Review loop
// finished:` (review-flow.ts's agentEnded). On 2026-12-02 the ledger review's agent was killed for
// memory and main wrote a resume prompt by hand 36 seconds later; the app has everything that prompt
// needed. So the review is restarted once, at re-review when the loop's threads are on the pull request
// already, since a fresh first round would post every finding again beside the threads it left. A second
// death in the same review is no passing accident: it stops there, and main is told.
// Nothing once the loop finished: the agent died in the wait or the land after it, which its main hears
// of as any worker's death. A forge that cannot say (null) restarts it from the first round.
export type RestartChoice = 'nothing' | 'review' | 'rereview' | 'stop';

export function restartChoice(progress: LoopProgress | null, restartedBefore: boolean): RestartChoice {
  if (progress === 'finished') return 'nothing';
  if (restartedBefore) return 'stop';
  return progress === 'threads' ? 'rereview' : 'review';
}

export function reviewRestartedNotice(title: string, pullRequest: number, pane: string, after: string, rereview: boolean): string {
  const at = rereview ? ', at re-review of the threads its loop already posted' : '';
  return `The review of "${title}" on pull request #${pullRequest} restarted after ${after}, in pane ${pane}${at}.`;
}

export function reviewStoppedNotice(title: string, pullRequest: number, after: string): string {
  return `The review of "${title}" on pull request #${pullRequest} ended again before its loop finished, after ${after}. `
    + 'It was restarted once already, so the app does not restart it again.';
}

export function restartRefusedNotice(title: string, after: string, refused: string): string {
  return `The review of "${title}" ended after ${after}, and its restart was refused: ${refused}.`;
}
