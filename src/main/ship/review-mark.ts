// A GitHub review's set-up, made by the app before the review's agent starts: the pull request marked a
// draft while the loop runs, so CI waits for the loop rather than running on every fix push, and the
// `Review loop started.` comment. Seventeen review sessions spent their first turn on these same calls
// (sweep of 2026-12-02); the prompt is handed what happened here instead (reviewPrompt in review.ts).

import { type GitHubPorts, retried } from '../command/gh-answer';
import { writePullRequest } from '../command/pull-request-write-cli';
import { STARTED } from './review-finished';

// What the mark found, which decides the close: only a pull request that was a draft stays one. An
// unread flag is read again at the close by the agent, so a person's draft is never landed on a gh error.
export type DraftMark = 'was ready' | 'was a draft' | 'could not mark it a draft' | 'could not read the draft flag';

export const STARTED_COMMENT = `${STARTED} Fix commits land here while it runs; CI waits until it finishes.`;

export async function markReviewStarted(ports: GitHubPorts, pullRequest: number): Promise<DraftMark> {
  const target = String(pullRequest);
  const read = await retried(ports, ['pr', 'view', target, '--json', 'isDraft', '-q', '.isDraft']);
  // Only `true` is a draft: a gh error prints nothing, and reading that as a draft skipped the land.
  const draft = read.ok ? read.output.trim() : '';
  let mark: DraftMark = 'could not read the draft flag';
  if (draft === 'true') mark = 'was a draft';
  else if (draft === 'false') {
    const undone = await writePullRequest(ports, { verb: 'ready', target, undo: true });
    mark = undone.ok ? 'was ready' : 'could not mark it a draft';
  }
  // The comment only informs: nothing reads it, so a failed post does not hold the review.
  await writePullRequest(ports, { verb: 'comment', target, body: STARTED_COMMENT });
  return mark;
}

// A start that failed after the mark: a pull request this mark made a draft is marked ready again, or
// the next start would read it as the person's draft and never mark it ready at the close.
export async function unmarkReviewStarted(ports: GitHubPorts, pullRequest: number, mark: DraftMark): Promise<void> {
  if (mark === 'was ready') await writePullRequest(ports, { verb: 'ready', target: String(pullRequest), undo: false });
}
