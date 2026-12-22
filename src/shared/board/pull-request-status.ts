import { flightParts, type Card } from './board';

// The one thing a card says about its pull request beyond its number (board-decision-9): its checks,
// its review and whether it can merge, read from `gh` by main (pull-request-status.ts there) and
// drawn here. The help's board blurb and docs/board/README.md name the same glyphs.
export type PullRequestStatus = 'running' | 'failed' | 'approved' | 'mergeable' | 'merged';

// What main knows of a card's pull request: its glyph, null when it has nothing to say, and its
// address on the forge, null for a merged card known only from its trail after a restart. `since` is
// when main first saw this status, no earlier than the app's start; absent for that merged card.
// `turned` is true when main saw the status change rather than found it at its first sweep, so a
// status three days old is not read as news after a restart. `failedChecks` names the checks that
// failed, absent where the forge's answer carries no names (GitLab).
export type PullRequestShown = {
  status: PullRequestStatus | null; url: string | null; since?: number; turned?: boolean;
  failedChecks?: readonly string[];
};

export const PULL_REQUEST_GLYPHS: Record<PullRequestStatus, string> = {
  running: '◌',
  failed: '✗',
  approved: '✓',
  mergeable: '●',
  merged: '◆',
};

// The glyph's words, for the card's window, which has the room to say them.
export const PULL_REQUEST_WORDS: Record<PullRequestStatus, string> = {
  running: 'checks running',
  failed: 'checks failed',
  approved: 'approved',
  mergeable: 'ready to merge',
  merged: 'merged',
};

// The card's branch, pull request and that pull request's glyph, as one line; empty when it has none.
export function flightLine(card: Card, status: PullRequestStatus | null | undefined): string {
  return [...flightParts(card), ...(status ? [PULL_REQUEST_GLYPHS[status]] : [])].join(' · ');
}
