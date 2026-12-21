import { allCards, type Board } from '../../shared/board/board';
import type { PullRequestShown, PullRequestStatus } from '../../shared/board/pull-request-status';
import { merged, type PullRequest } from './pull-request-column';

// A pull request's glyph (board-decision-9), from the same list answer card.follow reads its column
// from: `gh pr list` with pullRequestListArguments asking for these fields too, or on GitLab
// `glab mr list` read into that shape (merge-request.ts). The glyph costs no second call.
// Held in memory, never written on the card: it changes every minute a check runs, and each write
// would be a commit pushed to origin.

const FAILED = new Set(['FAILURE', 'ERROR', 'TIMED_OUT', 'CANCELLED', 'ACTION_REQUIRED', 'STARTUP_FAILURE']);
const RUNNING = new Set(['PENDING', 'EXPECTED']);
// What gh pr checks calls "skipping": a job whose `if` was false, never a run that passed.
const SKIPPED = new Set(['SKIPPED', 'NEUTRAL']);

// Merged; else a failed check over a running one over the review over whether it can merge. Null for a
// closed pull request, and for an open one with nothing to say: conflicting, or waiting on a review.
export function pullRequestStatus(pull: PullRequest): PullRequestStatus | null {
  if (pull.state === 'MERGED') return 'merged';
  if (pull.state === 'CLOSED') return null;
  const { statusCheckRollup, reviewDecision, mergeable } = pull;
  const checks = checkStates(statusCheckRollup);
  if (checks.includes('failed')) return 'failed';
  if (checks.includes('running')) return 'running';
  if (reviewDecision === 'APPROVED') return 'approved';
  if (reviewDecision === 'REVIEW_REQUIRED' || reviewDecision === 'CHANGES_REQUESTED') return null;
  return mergeable === 'MERGEABLE' ? 'mergeable' : null;
}

// At least one check ran and every one passed or was skipped: what pane status says of an open pull
// request the glyph has nothing for.
export function checksPassed(pull: PullRequest): boolean {
  const states = checkStates(pull.statusCheckRollup);
  return states.includes('passed') && states.every((state) => state === 'passed' || state === 'skipped');
}

// Checks on the head, every one of them skipped: no run yet, never a pass. Seen: a draft's pushes whose
// runs all skipped, called green by a wait (new-crm #1328). `pr wait` and `pr land` read it too.
export function onlySkipped(statusCheckRollup: unknown): boolean {
  const states = checkStates(statusCheckRollup);
  return states.length > 0 && states.every((state) => state === 'skipped');
}

// A check on the head still queued or running, which `pr wait` and `pr land` wait on rather than pass.
export const checksRunning = (statusCheckRollup: unknown): boolean => checkStates(statusCheckRollup).includes('running');

const checkStates = (statusCheckRollup: unknown) => (Array.isArray(statusCheckRollup) ? statusCheckRollup : []).map(checkState);

// A check run says `status` and, once completed, `conclusion`; a commit status says only `state`.
function checkState(check: unknown): 'failed' | 'running' | 'skipped' | 'passed' {
  const { status, conclusion, state } = (typeof check === 'object' && check !== null ? check : {}) as Record<string, unknown>;
  if (FAILED.has(String(conclusion ?? state))) return 'failed';
  if ((status !== undefined && status !== 'COMPLETED') || RUNNING.has(String(state))) return 'running';
  if (SKIPPED.has(String(conclusion))) return 'skipped';
  return 'passed';
}

export type PullRequestStatuses = {
  // What gh last said about a branch's pull request; true when that is not what it said before, so
  // main tells the board on screen to read again.
  record(projectPath: string, branch: string, pull: PullRequestShown | null): boolean;
  // Each card's glyph and address by id, for board:read. A card whose merge is on it is merged without
  // asking, which is how it still says so after a restart: it is never asked about again (followedBranch).
  of(projectPath: string, board: Board): Record<string, PullRequestShown>;
  // Each of the project's branches by name, for the manager's Needs you, which has the board already.
  ofProject(projectPath: string): Record<string, PullRequestShown>;
};

// ponytail: a card that leaves the followed set (Cancelled, a day in Done) keeps its last glyph until
// the app restarts; forget on leaving if a stale one ever misleads.
export function pullRequestStatuses(now = Date.now): PullRequestStatuses {
  const known = new Map<string, PullRequestShown | null>();
  const key = (projectPath: string, branch: string) => `${projectPath}\0${branch}`;
  return {
    record(projectPath, branch, pull) {
      const before = known.get(key(projectPath, branch)) ?? null;
      const since = before !== null && before.status === pull?.status ? before.since : now();
      known.set(key(projectPath, branch), pull && { ...pull, since });
      return before?.status !== pull?.status || before?.url !== pull?.url;
    },
    of(projectPath, board) {
      const shown: Record<string, PullRequestShown> = {};
      for (const card of allCards(board)) {
        const pull = card.branch === undefined ? null : known.get(key(projectPath, card.branch)) ?? null;
        if (merged(card)) shown[card.id] = { status: 'merged', url: pull?.url ?? null };
        else if (pull) shown[card.id] = pull;
      }
      return shown;
    },
    ofProject(projectPath) {
      const prefix = key(projectPath, '');
      const shown: Record<string, PullRequestShown> = {};
      for (const [each, pull] of known) {
        if (pull && each.startsWith(prefix)) shown[each.slice(prefix.length)] = pull;
      }
      return shown;
    },
  };
}
