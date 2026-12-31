import { addComment, cardAt, hasPullRequestSettings, isPullRequestUnclear, typeProblem, isBefore, isFinishedColumn, reviewColumnIndex, selectionOf, type Board } from '../../shared/board/board';
import { isWorkOver } from '../../shared/board/pull-request-line';
import { isClosedUnmerged } from '../board/pull-request-column';

// What the board says of a card whose worktree may be done with (finished-worktree-sweep.ts).

// The pull request card.follow found for this card, from the project's board: the number, while the
// card sits in Review or past it. card.follow puts it there when the pull request opens and moves the card
// to Done only after the merge (board-decision-6), so a number on a card in Done is the one that merged,
// and the sweep needs it to clear that card's worktree. Not before Review: a card back in Doing after its
// pull request closed unmerged keeps that number, and a fresh ship of it has opened nothing yet. Not in
// Cancelled, wherever that column sits, and on a board with no Review column only once the card is
// finished: it has no other column to be in or past.
//
// With pull request settings a column's place says nothing: a QA column can stand on either side of the one
// for open ones. There the last line about the pull request tells one that closed from one that is open.
export function followedPullRequest(board: Board, cardId: string): number | null {
  const at = selectionOf(board, cardId);
  if (at === null || isCancelled(board, cardId)) return null;
  const card = board.columns[at.column].cards[at.card];
  const review = reviewColumnIndex(board);
  const hasNoneYet = hasPullRequestSettings(board) ? isClosedUnmerged(card) : review === -1 || isBefore(board, at.column, review);
  return hasNoneYet && !isFinishedColumn(board, at.column) ? null : card.pullRequest ?? null;
}

export function isCancelled(board: Board, cardId: string): boolean {
  const at = selectionOf(board, cardId);
  return at !== null && board.columns[at.column].type === 'cancelled';
}

// Whether what this card's column is, or Review's, cannot be told: the board's files want mending, or
// the card's column is not on the board. The sweep then leaves the card for a later tick: with a cancelled
// column's type misspelt, the card reads as past Review and its worktree would be removed.
export function columnUnclear(board: Board, cardId: string): boolean {
  const at = selectionOf(board, cardId);
  return at !== null && (board.columns[at.column].unlisted === true || isPullRequestUnclear(board)
    || (typeProblem(board, at.column) ?? typeProblem(board, reviewColumnIndex(board))) !== null);
}

// Whether the card's work may still need its worktree. Null for a card this board does not mention: it was
// deleted, or its file did not parse and was set aside, and neither says the work is over.
//
// A board with no Review column cannot say a card is past it. Nor can one say it of a card in an unlisted
// column, which stands last whatever it was. A finished or cancelled card is false wherever its column
// sits; the sweep asks followedPullRequest before this and leaves that worktree alone (board-decision-4).
//
// With pull request settings no place tells that a card is done, only a merge does, until the card is moved
// back to work: its worktree is then a new one, and removing it would take what the agent left there.
export function needsWorktree(board: Board, cardId: string): boolean | null {
  const at = selectionOf(board, cardId);
  if (!at) return null;
  if (isFinishedColumn(board, at.column)) return false;
  if (hasPullRequestSettings(board)) return !isWorkOver(board, at.column, board.columns[at.column].cards[at.card]);
  const review = reviewColumnIndex(board);
  return review === -1 || at.column === review || isBefore(board, at.column, review);
}

// The project's board with a line on the card saying why its worktree is still on disk: the sweep runs on
// a timer, so nobody waits on an answer. Null when the card already ends on this very line.
export function worktreeKept(board: Board, cardId: string, reason: string): Board | null {
  const at = selectionOf(board, cardId);
  const line = `Worktree kept: ${reason}`;
  if (!at || cardAt(board, at)?.comments?.at(-1)?.body === line) return null;
  return addComment(board, at, line).board;
}
