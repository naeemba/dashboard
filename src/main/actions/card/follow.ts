import { columnNamed, isPullRequestUnclear, moveCardById, pullRequestLabel, selectionOf, type Board } from '../../../shared/board/board';
import type { CardMoveResult, Refused } from '../../../shared/app/bridge';
import { brokenFilesRefusal, findCard } from '../../board/board-cli';
import { merged } from '../../../shared/board/pull-request-line';
import { followedBranch, followStep, type PullRequest, type RunHold } from '../../board/pull-request-column';
import { isOthersTurn } from '../../board/pull-request-turn';
import { action, isRefused, type CardIdPorts } from '../action';
import { cardInput, type CardInput } from './card-input';
import type { CardMoveInput } from './move';

export type CardFollowPorts = CardIdPorts & {
  // The project's board, without salvage, as card.move reads it.
  read(projectPath: string): { board: Board; brokenFiles: string[] };
  // The branch on the card's worktree record, for a card shipped before a ship wrote it on the card.
  worktreeBranch(projectPath: string, id: string): string | undefined;
  // The branch's pull request, asked of the project's forge (branchPullRequests). Throws when it cannot answer.
  pullRequestOf(projectPath: string, branch: string): Promise<PullRequest | null>;
  // Whether the card's run holds what its pull request does, or its move has overruled it (run-moves.ts), and
  // the forge's answer noted for one that was overruled before it was asked.
  runHold(id: string): RunHold;
  answered(id: string): void;
  // The project's git user.name, and how long this app has left the move to another one, which starts over once
  // nothing is left to it (pull-request-turn.ts).
  person(projectPath: string): Promise<string | undefined>;
  leftFor(id: string, pull: PullRequest): number;
  taken(id: string): void;
  // The card's number, branch and line, written and sent to origin behind it.
  write(projectPath: string, board: Board): void;
  // The run and the worker of a card just written as merged ended, before its new column starts anything. A
  // failure in it is logged there: it is never a reason for that column not to start.
  endAtMerge(projectPath: string, board: Board): Promise<void>;
  // card.move, for the column: what entering it starts is its table's to say.
  move(input: CardMoveInput): Promise<CardMoveResult | Refused>;
  now(): number;
};

// `ran` is what the move started, absent when there was no move: a review start that asked for the
// follow knows from it when the move already started the review.
export type CardFollowAnswer = { output: string } & Partial<Pick<CardMoveResult, 'ran'>>;

// A card's column set from its pull request (board-decision-6): found from its branch through the
// project's forge (forge.ts), the number recorded, a line said when the state differs from the last
// one about that pull request, and the move made through card.move as the app's own.
// pull-request-column.ts holds every decision; this reads, asks and writes.
export const cardFollow = action<CardFollowPorts, CardInput, CardFollowAnswer>('card.follow', {
  words: ['id'],
  cardIds: ['id'],
  input: cardInput,
  async run(ports, { projectPath, id }) {
    const before = ports.read(projectPath);
    if (before.brokenFiles.length > 0) return { refused: brokenFilesRefusal(before.brokenFiles) };
    const at = findCard(before.board, id);
    if ('message' in at) return { refused: at.message };
    const card = before.board.columns[at.column].cards[at.card];
    const worktreeBranch = ports.worktreeBranch(projectPath, id);
    const branch = followedBranch(card, before.board.columns[at.column], worktreeBranch, ports.now());
    if (branch === undefined || isPullRequestUnclear(before.board)) {
      // The last thing its pull request does is in, so no answer is left to overrule.
      if (merged(card)) ports.answered(id);
      return { output: `"${card.title}" is not followed` };
    }
    const wasMoved = ports.runHold(id) === 'moved';
    const mayBeOthers = worktreeBranch === undefined && before.board.columns.some(({ instruction }) => instruction !== undefined);
    const [pull, person] = await Promise.all([ports.pullRequestOf(projectPath, branch), mayBeOthers ? ports.person(projectPath) : undefined]);
    // Read again: the forge takes seconds, and a move made meanwhile is the board this step lands on.
    const { board } = ports.read(projectPath);
    if (isPullRequestUnclear(board)) return { output: `"${card.title}" is not followed` };
    const step = followStep(board, id, branch, pull, ports.runHold(id));
    if (pull !== null && isOthersTurn({ board, cardId: id, step, pull, hasWorktree: worktreeBranch !== undefined, person, leftFor: () => ports.leftFor(id, pull) })) {
      return { output: `"${card.title}" is left to the app that has its worktree` };
    }
    ports.taken(id);
    // Not for a move made while the forge was being asked: its answer can be from before that.
    if (wasMoved) ports.answered(id);
    if (step.board !== null && pull?.state === 'MERGED') return followMerge(ports, projectPath, id, step.board, step.column, pull.number);
    if (step.board !== null) ports.write(projectPath, step.board);
    if (step.column === null) return { output: pull === null ? `${branch} has no pull request` : `"${card.title}" follows ${pullRequestLabel(pull.number)}` };
    return moveTo(ports, { projectPath, id, column: step.column });
  },
});

async function moveTo(ports: CardFollowPorts, to: Pick<CardMoveInput, 'projectPath' | 'id' | 'column' | 'from'>): Promise<CardFollowAnswer | Refused> {
  const moved = await ports.move({ ...to, source: 'automatic', askedFrom: null });
  return isRefused(moved) ? moved : { output: moved.output, ran: moved.ran };
}

// The merge's line and its move in one write: the line says never to ask again, and ending the run waits for
// its pane to close, so an app that stops meanwhile would leave the card where it was for good. card.move then
// only starts what the column does, as after a move the screen has saved.
async function followMerge(ports: CardFollowPorts, projectPath: string, id: string, said: Board, column: string | null, number: number): Promise<CardFollowAnswer | Refused> {
  const from = columnOf(said, id);
  const board = column === null ? said : moveCardById(said, id, columnNamed(said, column)) ?? said;
  ports.write(projectPath, board);
  await ports.endAtMerge(projectPath, board);
  if (column === null) return { output: `card ${id} follows ${pullRequestLabel(number)}` };
  // A move made during that wait is the person's, and stands.
  if (columnOf(ports.read(projectPath).board, id) !== column) return { output: `card ${id} has moved on from ${column}` };
  return moveTo(ports, { projectPath, id, column, from });
}

function columnOf(board: Board, id: string): string | undefined {
  const at = selectionOf(board, id);
  return at === null ? undefined : board.columns[at.column].name;
}
