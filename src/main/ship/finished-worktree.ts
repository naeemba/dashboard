import { addComment, cardAt, isPullRequestUnclear, typeProblem, isFinishedColumn, selectionOf, type Board } from '../../shared/board/board';
import { isWorkOver } from '../../shared/board/pull-request-line';
import { isClosedUnmerged } from '../board/pull-request-column';

// What the board says of a card whose worktree may be done with (finished-worktree-sweep.ts).

// The number of the pull request card.follow found for this card, from the project's board. The sweep needs it to
// clear the card's worktree. A column's place says nothing of it: a QA column can stand on either side of the one
// for open ones. Not for a pull request that closed unmerged, unless the card is finished: the number stays on the
// card, and new work on it has opened nothing yet. Not for a cancelled card.
export function followedPullRequest(board: Board, cardId: string): number | null {
  const at = selectionOf(board, cardId);
  if (at === null || isCancelled(board, cardId)) return null;
  const card = board.columns[at.column].cards[at.card];
  return isClosedUnmerged(card) && !isFinishedColumn(board, at.column) ? null : card.pullRequest ?? null;
}

export function isCancelled(board: Board, cardId: string): boolean {
  const at = selectionOf(board, cardId);
  return at !== null && board.columns[at.column].type === 'cancelled';
}

// Whether what this card's column is, or where pull requests go, cannot be told: the board's files want
// mending, or the card's column is not on the board. The sweep then leaves the card for a later tick: with a
// cancelled column's type misspelt, its worktree could be removed.
export function columnUnclear(board: Board, cardId: string): boolean {
  const at = selectionOf(board, cardId);
  return at !== null && (board.columns[at.column].unlisted === true || isPullRequestUnclear(board) || typeProblem(board, at.column) !== null);
}

// Whether the card's work may still need its worktree. Null for a card this board does not mention: it was
// deleted, or its file did not parse and was set aside, and neither says the work is over.
//
// A finished or cancelled card is false wherever its column sits; the sweep asks followedPullRequest before this
// and leaves a cancelled one's worktree alone (board-decision-4). Elsewhere only a merge tells that a card is done,
// until the card is moved back to work: its worktree is then a new one, and removing it would take what the agent
// left there. Only its place before the column for merged ones tells that move: on a board without one, a merged
// card is done in every column.
export function needsWorktree(board: Board, cardId: string): boolean | null {
  const at = selectionOf(board, cardId);
  return at && !isWorkOver(board, at.column, board.columns[at.column].cards[at.card]);
}

// The project's board with a line on the card saying why its worktree is still on disk: the sweep runs on
// a timer, so nobody waits on an answer. Null when the card already ends on this very line.
export function worktreeKept(board: Board, cardId: string, reason: string): Board | null {
  const at = selectionOf(board, cardId);
  const line = `Worktree kept: ${reason}`;
  if (!at || cardAt(board, at)?.comments?.at(-1)?.body === line) return null;
  return addComment(board, at, line).board;
}
