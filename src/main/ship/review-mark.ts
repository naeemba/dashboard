// A GitHub review's set-up, made by the app before the review's agent starts: the pull request marked a
// draft while the loop runs, so CI waits for the loop rather than running on every fix push, and the
// start comment. Seventeen review sessions spent their first turn on these same calls (sweep of
// 2026-12-02); the prompt is handed what happened here instead (reviewPrompt in review.ts).

import { type GitHubPorts, retried } from '../command/gh-answer';
import { plainReady, writePullRequest } from '../command/pull-request-write-cli';

// What the mark found, which decides the close: only a pull request that was a draft stays one. An
// unread flag is read again at the close by the agent, so a person's draft is never landed on a gh error.
export type DraftMark = 'was ready' | 'was a draft' | 'could not mark it a draft' | 'could not read the draft flag';

// Main is told of a start by the app (review-notices.ts), never by looking for this comment.
export const STARTED_COMMENT = 'Review loop started. Fix commits land here while it runs; CI waits until it finishes.';

async function markDraft(ports: GitHubPorts, target: string): Promise<DraftMark> {
  const read = await retried(ports, ['pr', 'view', target, '--json', 'isDraft', '-q', '.isDraft']);
  // Only `true` is a draft: a gh error prints nothing, and reading that as a draft skipped the land.
  const draft = read.ok ? read.output.trim() : '';
  if (draft === 'true') return 'was a draft';
  if (draft !== 'false') return 'could not read the draft flag';
  return (await plainReady(ports, target, true)).ok ? 'was ready' : 'could not mark it a draft';
}

export async function markReviewStarted(ports: GitHubPorts, pullRequest: number): Promise<DraftMark> {
  const target = String(pullRequest);
  // The comment only informs: nothing reads it, so a failed post does not hold the review.
  const [mark] = await Promise.all([markDraft(ports, target), writePullRequest(ports, { verb: 'comment', target, body: STARTED_COMMENT })]);
  return mark;
}

// A start that failed after the mark: a pull request this mark made a draft is marked ready again, or
// the next start would read it as the person's draft and never mark it ready at the close. A plain
// ready, without `pr ready`'s conflict check: it only puts back what was there.
export async function unmarkReviewStarted(ports: GitHubPorts, pullRequest: number, mark: DraftMark): Promise<void> {
  if (mark === 'was ready') await plainReady(ports, String(pullRequest), false);
}
