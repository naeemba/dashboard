import { instructionOf, isColumnNamed, isOthersCard, selectionOf, type Board } from '../../shared/board/board';
import type { FollowStep, PullRequest } from './pull-request-column';

// Whether this app makes a pull request's move, or leaves it to another app on the same board
// (board-decision-28). A move into a column with an instruction starts its run in the app that makes it, and
// that is to be the one with the card's worktree. A card in such a column may be on a run there, which only
// the app it runs in can see. So may one where such a column has its cards sit, but that is also where cards
// are worked with no run on them (board-decision-31).

// How long an app without the worktree leaves such a move to one that has it: a few of its checks.
export const LEFT_TO_OTHERS_MS = 5 * 60 * 1000;

export type Turn = {
  board: Board;
  cardId: string;
  step: FollowStep;
  pull: PullRequest;
  hasWorktree: boolean;
  // This Dashboard's person, undefined when git names none.
  person: string | undefined;
  // How long this app has left the move to others, from its first asking.
  leftFor: () => number;
};

export function isOthersTurn({ board, cardId, step, pull, hasWorktree, person, leftFor }: Turn): boolean {
  const at = selectionOf(board, cardId);
  if (hasWorktree || at === null || (step.board === null && step.column === null)) return false;
  const column = board.columns[at.column];
  const isOpen = pull.state !== 'MERGED';
  const mayBeOnRun = isOpen && column.instruction !== undefined;
  const startsRun = step.column !== null && instructionOf(board, step.column) !== undefined;
  const maySit = isOpen && board.columns.some(({ instruction, working }) => instruction !== undefined && working !== undefined && isColumnNamed(working, column.name));
  if (!mayBeOnRun && !maySit && !startsRun) return false;
  // Not after any wait: a run can go on for hours, and its result or the person moves the card.
  return isOthersCard(column.cards[at.card], person) || (mayBeOnRun && column.type !== 'finished') || leftFor() < LEFT_TO_OTHERS_MS;
}

// Since when each card's move is left to others, for as long as the app runs.
export function turnsLeft(now: () => number) {
  const left = new Map<string, { move: string; since: number }>();
  return {
    leftFor(cardId: string, { number, state }: PullRequest): number {
      const move = `${number} ${state}`;
      const before = left.get(cardId);
      const since = before?.move === move ? before.since : now();
      left.set(cardId, { move, since });
      return now() - since;
    },
    // Nothing is left to another app now: the same move later, as of a pull request opened again, waits anew.
    taken(cardId: string): void {
      left.delete(cardId);
    },
  };
}
