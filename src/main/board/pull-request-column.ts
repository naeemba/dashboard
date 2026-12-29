import {
  addComment, isPullRequestNumber, pullRequestColumnIndex, selectionOf, setBranch, setPullRequest,
  type Board, type Card, type Column,
} from '../../shared/board/board';

// Every decision behind a card's column following its pull request (board-decision-6): which cards are
// asked about, what `gh` answered, and what that does to the card. card.follow runs it; the sweep in
// pull-request-sweep.ts says when.

export type PullRequestState = 'OPEN' | 'MERGED' | 'CLOSED';
// The last three are what the card's glyph is read from (pull-request-status.ts), as gh sent them:
// only that file reads them, and it checks each.
export type PullRequest = {
  number: number; state: PullRequestState; title: string; url: string;
  statusCheckRollup?: unknown; reviewDecision?: unknown; mergeable?: unknown; headRefOid?: unknown; headRefName?: unknown;
};

// A Done card is asked about for this long after it last changed, then never again. Long enough to
// catch a card moved to Done before its pull request merged, which is how kamandsystem #19 sat in Done
// unmerged; short enough that the app's first run does not ask `gh` about every card ever finished.
export const DONE_FOLLOWED_MS = 24 * 60 * 60 * 1000;

// The three things the app says on a card, one per pull request and state. The first words are how
// the app knows it has said one already, so they never change: the title after them may.
const SAID = { OPEN: 'opened', MERGED: 'merged', CLOSED: 'closed without merging' } as const;

// What `gh pr list` asks for: what the comments name, what the card's glyph is read from
// (pull-request-status.ts), the head commit a merged one ended on (mergedHead in finished-work.ts),
// and the branch pane status names each open one by (headRefName).
const PULL_REQUEST_FIELDS = 'number,state,title,url,statusCheckRollup,reviewDecision,mergeable,headRefOid,headRefName';

// `gh pr list` for one branch, every state, newest first.
export function pullRequestListArguments(branch: string): string[] {
  return ['pr', 'list', '--head', branch, '--state', 'all', '--json', PULL_REQUEST_FIELDS, '--limit', '20'];
}

// Every open one of the project, for pane status.
export function openPullRequestListArguments(): string[] {
  return ['pr', 'list', '--state', 'open', '--json', PULL_REQUEST_FIELDS, '--limit', '100'];
}

// The pull request a branch stands for, from `gh pr list`'s JSON: an open one first, since a branch
// whose first pull request was closed may have opened a second; otherwise the newest. Null when the
// branch has none yet. Throws on what is not JSON, which the sweep logs as gh failing.
export function latestPullRequest(json: string): PullRequest | null {
  return latestListed(JSON.parse(json));
}

// The same pick from a list already parsed, which merge-request.ts hands over in gh's shape.
export function latestListed(listed: unknown): PullRequest | null {
  const pulls = listedPullRequests(listed);
  return pulls.find((pull) => pull.state === 'OPEN') ?? pulls[0] ?? null;
}

// What of a parsed list is a pull request, in its order.
export function listedPullRequests(listed: unknown): PullRequest[] {
  return (Array.isArray(listed) ? listed : []).filter(isPullRequest);
}

function isPullRequest(value: unknown): value is PullRequest {
  if (typeof value !== 'object' || value === null) return false;
  const { number, state, title, url } = value as Record<string, unknown>;
  return isPullRequestNumber(number) && typeof state === 'string' && Object.hasOwn(SAID, state)
    && typeof title === 'string' && typeof url === 'string';
}

function saidPrefix(pullRequest: number, state: PullRequestState): string {
  return `Pull request #${pullRequest} ${SAID[state]}`;
}

// What one of the lines above says, or undefined for any other comment. The app takes such a line as its own
// record of the pull request, so `board comment` refuses one (board-cli.ts).
export function pullRequestLine(body: string): { pullRequest: number; state: PullRequestState } | undefined {
  const pullRequest = Number(/^Pull request #(\d+) /.exec(body)?.[1]);
  const state = (Object.keys(SAID) as PullRequestState[]).find((each) => body.startsWith(saidPrefix(pullRequest, each)));
  return state === undefined ? undefined : { pullRequest, state };
}

// `into` only for a closed one whose card moves: on a card in Todo it says so and leaves it.
export function pullRequestComment(pull: PullRequest, into: string | null = null): string {
  const moved = into === null ? '' : `; moved to ${into}`;
  return `${saidPrefix(pull.number, pull.state)}: ${pull.title} ${pull.url}${moved}`;
}

// Whether the card's merge is on it: the last thing its pull request does.
export function merged(card: Card): boolean {
  return mergeLine(card) !== undefined;
}

// When the merge was put on the card. Before it, or on a line with no time, it is later than nothing.
export function mergedAt(card: Card): number {
  const at = mergeLine(card)?.at;
  return at === undefined ? -Infinity : Date.parse(at);
}

// Whether the last thing said about the card's pull request is that it closed: the number stays on the
// card, and new work on it has opened nothing yet.
export function isClosedUnmerged(card: Card): boolean {
  return card.pullRequest !== undefined && lastSaid(card, card.pullRequest) === 'CLOSED';
}

function mergeLine({ pullRequest, comments }: Card): { at?: string } | undefined {
  return comments?.find(({ body }) => {
    const line = pullRequestLine(body);
    return line?.pullRequest === pullRequest && line?.state === 'MERGED';
  });
}

// The state the newest line about this pull request said, or undefined before any. A pull request
// closed and reopened says opened again, since the last line about it is the close.
function lastSaid(card: Card, pullRequest: number): PullRequestState | undefined {
  return card.comments?.map(({ body }) => pullRequestLine(body)).findLast((line) => line?.pullRequest === pullRequest)?.state;
}

// Whether the app asks `gh` about this card at all. Not without a branch: a research card has none and
// main moves it as it always has. Not in a cancelled column: it will not be done (board-decision-4).
// Not in one whose settings have a mistake: it may be a cancelled one. Not once its merge is on it:
// that is the last thing a pull request does. And a finished card only for a day after it last changed
// (DONE_FOLLOWED_MS), as one in a column the board does not have, which can be a Done taken off it.
// The branch asked about, the card's own or else its worktree record's, or undefined when the card is
// not followed.
export function followedBranch(card: Card, { type, problem, unlisted }: Pick<Column, 'type' | 'problem' | 'unlisted'>, worktreeBranch: string | undefined, now: number): string | undefined {
  const branch = card.branch ?? worktreeBranch;
  if (branch === undefined || type === 'cancelled' || problem !== undefined) return undefined;
  if (merged(card)) return undefined;
  if (type !== 'finished' && unlisted !== true) return branch;
  const changed = card.updatedAt === undefined ? Number.NaN : Date.parse(card.updatedAt);
  return now - changed < DONE_FOLLOWED_MS ? branch : undefined;
}

// What a pull request does to its card. `board` is the card with the number, the branch and the line
// written, or null when none of that changed; `column` is where card.move takes it, or null to leave it.
export type FollowStep = { board: Board | null; column: string | null };

// What the card's runs make of an open or a closed pull request (board-decision-28). `on` holds it: nothing
// is said, so it still moves the card once the run ends without moving it. `moved` is a card its run's
// result, or a person past its run, has moved since the forge was last asked: that move is the one, so the
// state is said and moves nothing.
export type RunHold = 'none' | 'on' | 'moved';

// Each state moves the card once, when it differs from the last line said about that pull request,
// and says so on the card, so a person who moves the card on afterwards is not overruled every tick.
// A reopened pull request is a new open. One exception: an open pull request takes a card out of
// a finished column every time, since finished says merged. A board without the column a state goes to
// keeps the card where it is.
//
// - open: into the column for open ones.
// - merged: into the column for merged ones, unless it is in a finished column already. No run holds it.
// - closed unmerged: into the column for closed ones, from the one for open ones or a finished column; from
//   anywhere else it only says so.
export function followStep(board: Board, cardId: string, branch: string, pull: PullRequest | null, run: RunHold = 'none'): FollowStep {
  const at = selectionOf(board, cardId);
  if (at === null || pull === null) return { board: null, column: null };
  const card = board.columns[at.column].cards[at.card];
  const hold = pull.state === 'MERGED' ? 'none' : run;
  const first = hold !== 'on' && lastSaid(card, pull.number) !== pull.state;
  const to = hold === 'on' ? -1 : target(board, at.column, pull.state, first && hold === 'none');
  const into = to === -1 || to === at.column ? null : board.columns[to].name;
  let next = board;
  if (card.pullRequest !== pull.number) next = setPullRequest(next, at, pull.number).board;
  if (card.branch === undefined) next = setBranch(next, at, branch).board;
  if (first) next = addComment(next, at, pullRequestComment(pull, pull.state === 'CLOSED' ? into : null)).board;
  return { board: next === board ? null : next, column: into };
}

// The index of the column the card goes to, or -1 to leave it. `first` when the state may move it at all.
function target(board: Board, from: number, state: PullRequestState, first: boolean): number {
  const isFinished = board.columns[from].type === 'finished';
  const opened = pullRequestColumnIndex(board, 'pullRequestOpened');
  if (state === 'OPEN') return first || isFinished ? opened : -1;
  if (!first) return -1;
  if (state === 'MERGED') return isFinished ? -1 : pullRequestColumnIndex(board, 'pullRequestMerged');
  return from === opened || isFinished ? pullRequestColumnIndex(board, 'pullRequestClosed') : -1;
}
