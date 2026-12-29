import { addComment, columnProblem, isColumnNamed, isCommentBody, listedColumn, selectionOf, type Board } from '../../../shared/board/board';
import type { CardMoveResult, Refused } from '../../../shared/app/bridge';
import { isRunResult, RUN_RESULTS, type RunEnd, type RunResult } from '../../../shared/board/column-run';
import { brokenFilesRefusal } from '../../board/board-cli';
import type { ColumnRun } from '../../columns/column-runs';
import { action, isNeedless, isRefused, type CardIdPorts } from '../action';
import { cardInput, type CardInput } from './card-input';
import type { CardMoveInput } from './move';

type CardResultInput = CardInput & { result: RunResult; reason: string };

export type CardResultPorts = CardIdPorts & {
  read(projectPath: string): { board: Board; brokenFiles: string[] };
  write(projectPath: string, board: Board): void;
  // card.move, as the app's own.
  move(input: CardMoveInput): Promise<CardMoveResult | Refused>;
  // The run on the card, and what is kept of it (column-runs.ts).
  reporting(id: string): ColumnRun | Refused;
  reported(run: ColumnRun, result: RunResult): void;
  mark(run: ColumnRun, ended: RunEnd, reason: string): void;
  tellMain(projectPath: string, text: string): void;
};

const ENDS: Record<RunResult, RunEnd> = { pass: 'passed', fail: 'failed' };
const OVER = 'Commit anything you left uncommitted, since the card\'s next run waits for it, and end your turn: this pane closes after it.';

// The result of a column's run, from its agent: the reason on the card, then the card to the column named
// for it (board-decision-23). A card with nowhere to go stays with a mark on it. Taken once a run, and only
// while one is on the card. The project is the run's own: a worktree that has the board's files names
// itself.
export const cardResult = action<CardResultPorts, CardResultInput, { output: string }>('card.result', {
  words: ['id', 'result', 'reason'],
  cardIds: ['id'],
  input(raw) {
    const card = cardInput(raw);
    if (isRefused(card)) return card;
    const { result, reason } = raw;
    if (!isRunResult(result)) return { refused: `a result is ${RUN_RESULTS.join(' or ')}` };
    return isCommentBody(reason) ? { ...card, result, reason: reason.trim() } : { refused: 'a result needs its reason, a sentence or two for whoever has the card next' };
  },
  async run(ports, { id, result, reason }) {
    const run = ports.reporting(id);
    if (isRefused(run)) return run;
    const { projectPath, column: name } = run;
    const { board, brokenFiles } = ports.read(projectPath);
    if (brokenFiles.length > 0) return { refused: brokenFilesRefusal(brokenFiles) };
    const at = selectionOf(board, id);
    if (at === null) return { refused: `card ${id} is not on the board any more` };
    const ended = ENDS[result];
    ports.reported(run, result);
    ports.write(projectPath, addComment(board, at, `${name} ${ended}: ${reason}`).board);
    const said = `${name} ${ended}, and the reason is on the card`;
    if (at.column !== listedColumn(board, name)) return { output: `${said}. The card was moved out of ${name} meanwhile, so it stays where it is. ${OVER}` };
    // Read off the board of this moment: the person may have changed where it goes since the run began.
    const column = board.columns[at.column];
    const target = columnProblem(board, at.column) === null ? column[result] : undefined;
    if (target === undefined || isColumnNamed(target, name)) {
      ports.mark(run, ended, reason);
      return { output: `${said}. The card stays in ${name}, for the person. ${OVER}` };
    }
    const moved = await ports.move({ projectPath, id, column: target, source: 'automatic', askedFrom: null });
    // The agent can do nothing about what its card's next column answers, and its pane is about to close.
    if (isRefused(moved) && !isNeedless(moved)) ports.tellMain(projectPath, `"${run.title}" ${ended} ${name}: ${moved.refused}`);
    return { output: `${said}. The card goes to ${target}. ${OVER}` };
  },
});
