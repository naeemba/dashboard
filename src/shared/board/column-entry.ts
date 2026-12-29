import { columnProblem, isColumnNamed, REVIEW_COLUMN, SHIP_COLUMN, type Board, type Column } from './board';
import { isManagerPath } from '../manager/manager';

// What moved a card. `user` is a gesture on the board, `command` is `dashboard board move`, and
// `automatic` is the app itself: the review sweep moving a shipped card into Review once its pull
// request appears. A card file edited by anything else — an agent writing its worktree's board — is
// not a move request at all and never reaches this table.
export const MOVE_SOURCES = ['user', 'command', 'automatic'] as const;
export type MoveSource = (typeof MOVE_SOURCES)[number];

export function isMoveSource(value: unknown): value is MoveSource {
  return MOVE_SOURCES.some((source) => source === value);
}

// The action entering a column starts, or nothing. `run` is an agent on the column's own instruction.
export type ColumnEntry = 'ship' | 'review' | 'run' | 'nothing';

export type Entering = {
  // The column the card is now in, its name matched the way columnNamed matches. One the board does not
  // have (Column.unlisted) starts nothing, whatever its name.
  column: Pick<Column, 'name' | 'unlisted' | 'instruction'>;
  source: MoveSource;
  // settings.review.autoLoop: whether a card that reaches Review on its own starts its review loop.
  autoLoop: boolean;
  // Whether the board is a project's own. A worktree's board is its agent's working copy and the
  // manager's has no repository behind it, so entering a column there means nothing.
  projectBoard: boolean;
};

// The one table of what a move means (actions-decision-1). Every move, from the screen, the command or
// the sweep, asks it, so a column cannot mean one thing to a drag and another to `board move`.
export function columnEntry({ column, source, autoLoop, projectBoard }: Entering): ColumnEntry {
  if (!projectBoard || column.unlisted === true) return 'nothing';
  // Ahead of the names: a column named Ship or Review does what its instruction says (board-decision-23).
  if (column.instruction !== undefined) return 'run';
  if (isColumnNamed(column.name, SHIP_COLUMN)) return 'ship';
  // A card that reached Review on its own waits there when the loop is off; one sent there by a
  // person always starts it, which is how a user with the setting off starts a loop by hand.
  if (isColumnNamed(column.name, REVIEW_COLUMN)) return source !== 'automatic' || autoLoop ? 'review' : 'nothing';
  // Every other column starts nothing, Cancelled among them: a cancelled card is kept, not worked
  // (board-decision-4).
  return 'nothing';
}

// Why a card in this column has nothing to run again, or null. The board offers it only on null.
export function runAgainRefusal(board: Board, columnIndex: number, projectBoard: boolean): string | null {
  if (!projectBoard) return 'only a card on a project\'s own board runs its column';
  const problem = columnProblem(board, columnIndex);
  if (problem !== null) return problem;
  const column = board.columns[columnIndex];
  const entry = columnEntry({ column, source: 'user', autoLoop: false, projectBoard });
  return entry === 'run' ? null : `${column.name} has no instruction to run`;
}

// What the screen asks main about once its own move is saved, 'nothing' for a move it asks nothing
// about. A card that stayed in its column has entered nothing: reordered inside Ship, or pushed against
// the edge of a board with Ship last. Any move into another column asks, in either direction, as the
// agreed design has it (board-decision-2). The manager's board has no repository behind it.
export function screenMoveEntry(
  projectPath: string, column: Entering['column'], from: number, to: number,
): ColumnEntry {
  if (from === to) return 'nothing';
  return columnEntry({ column, source: 'user', autoLoop: true, projectBoard: !isManagerPath(projectPath) });
}
