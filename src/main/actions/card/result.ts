import { addComment, columnProblem, isColumnNamed, isCommentBody, listedColumn, selectionOf, type Board, type Column } from '../../../shared/board/board';
import type { CardMoveResult, Refused } from '../../../shared/app/bridge';
import { isRunResult, RUN_RESULTS, type RunEnd, type RunResult, type RunVerdict } from '../../../shared/board/column-run';
import { brokenFilesRefusal } from '../../board/board-cli';
import type { ColumnRun } from '../../columns/column-runs';
import { action, isNeedless, isRefused, type CardIdPorts } from '../action';
import { cardInput, type CardInput } from './card-input';
import type { CardMoveInput } from './move';

// `private` keeps the reason on this computer: the board goes to the project's remote, and what an agent in the
// sandbox writes goes there only when it may push (agent-rights.ts).
type CardResultInput = CardInput & { result: RunResult; reason: string; private: boolean };

export type CardResultPorts = CardIdPorts & {
  read(projectPath: string): { board: Board; brokenFiles: string[] };
  write(projectPath: string, board: Board): void;
  // card.move, as the app's own.
  move(input: CardMoveInput): Promise<CardMoveResult | Refused>;
  // The run on the card, and what is kept of it (column-runs.ts).
  reporting(id: string): ColumnRun | Refused;
  // Answers why the run before it failed, when this is the card's second fail in the column.
  reported(run: ColumnRun, result: RunVerdict, reason: string): string | undefined;
  asked(run: ColumnRun, question: string): void;
  failedTwice(run: ColumnRun, before: string, reason: string): void;
  mark(run: ColumnRun, ended: RunEnd, reason: string): void;
  // The run's result moved the card: that move is the one, whatever its pull request did meanwhile (run-moves.ts).
  moved(projectPath: string, id: string): void;
  tellMain(projectPath: string, text: string): void;
};

const REASON_KEPT_BACK = 'its reason is in its last message, since its session may not push';
const ENDS: Record<RunVerdict, RunEnd> = { pass: 'passed', fail: 'failed' };
const OVER = 'Commit anything you left uncommitted, since the card\'s next run waits for it, and end your turn: this pane closes after it.';

// The result of a column's run, from its agent: the reason on the card, then the card to the column named
// for it (board-decision-23). A card with nowhere to go stays with a mark on it, and so does one on its second
// fail there. A question ends nothing: the agent waits for its answer (board-decision-25). Taken once a run,
// and only while one is on the card. The project is the run's own: a worktree that has the board's files names
// itself.
export const cardResult = action<CardResultPorts, CardResultInput, { output: string }>('card.result', {
  words: ['id', 'result', 'reason'],
  flags: { private: 'switch' },
  cardIds: ['id'],
  input(raw) {
    const card = cardInput(raw);
    if (isRefused(card)) return card;
    const { result, reason } = raw;
    if (!isRunResult(result)) return { refused: `a result is one of ${RUN_RESULTS.join(', ')}` };
    return isCommentBody(reason) ? { ...card, result, reason: reason.trim(), private: raw.private === true } : { refused: 'a result needs its reason, a sentence or two for whoever has the card next' };
  },
  async run(ports, { id, result, reason, private: isPrivate }) {
    const run = ports.reporting(id);
    if (isRefused(run)) return run;
    const { projectPath, column: name } = run;
    const { board, brokenFiles } = ports.read(projectPath);
    if (brokenFiles.length > 0) return { refused: brokenFilesRefusal(brokenFiles) };
    const at = selectionOf(board, id);
    if (at === null) return { refused: `card ${id} is not on the board any more` };
    if (result === 'question') {
      ports.asked(run, reason);
      return { output: 'The person sees your question, and the card stays where it is. End your turn: the answer comes to you here, and you report again once you are done.' };
    }
    const ended = ENDS[result];
    const failedBefore = ports.reported(run, result, reason);
    ports.write(projectPath, addComment(board, at, `${name} ${ended}: ${isPrivate ? REASON_KEPT_BACK : reason}`).board);
    const said = isPrivate ? `${name} ${ended}. Your reason is not on the card, since this session may not push: give it in your last message` : `${name} ${ended}, and the reason is on the card`;
    const own = listedColumn(board, name);
    const isThere = at.column === own;
    const isSitting = run.sitsIn !== undefined && at.column === listedColumn(board, run.sitsIn);
    // Read off the board of this moment: the person may have changed where it goes since the run began.
    const column: Column | undefined = board.columns[own];
    const target = columnProblem(board, own) === null ? column?.[result] : undefined;
    if (!(isThere || isSitting) || run.isLeft === true) {
      // Back in the column, as after an undo, the card shows how the run ended.
      if (isThere) ports.mark(run, ended, reason);
      // The person's own move on the screen ends the sitting, so another app or a command moved this one. One
      // that is where its result sends it is no news.
      else if (run.sitsIn !== undefined && (target === undefined || at.column !== listedColumn(board, target))) {
        ports.tellMain(projectPath, `"${run.title}" ${ended} ${name}, and that moved nothing: the card sat in ${run.sitsIn} and was moved to ${board.columns[at.column].name} meanwhile. Tell the person, since the card did not go where ${name} sends it.`);
      }
      return { output: `${said}. The card was moved meanwhile, so it stays where it is. ${OVER}` };
    }
    const stays = own === -1 ? `${name} is not on the board any more, so the card stays where it is` : `The card stays in ${name}`;
    if (failedBefore !== undefined) {
      ports.failedTwice(run, failedBefore, reason);
      return { output: `${said}. It is the second fail there, so nothing sends it on. ${stays}, for the person. ${OVER}` };
    }
    if (target === undefined || isColumnNamed(target, name)) {
      ports.mark(run, ended, reason);
      return { output: `${said}. ${stays}, for the person. ${OVER}` };
    }
    // From the run's own column: a card that sits where its result sends it has still to enter there.
    const moved = await ports.move({ projectPath, id, column: target, from: name, source: 'automatic', askedFrom: null });
    // Asked of the board: a move is refused too when only what the next column starts was.
    if (!isRefused(moved) || selectionOf(ports.read(projectPath).board, id)?.column === listedColumn(board, target)) ports.moved(projectPath, id);
    // The agent can do nothing about what its card's next column answers, and its pane is about to close.
    if (isRefused(moved) && !isNeedless(moved)) ports.tellMain(projectPath, `"${run.title}" ${ended} ${name}: ${moved.refused}`);
    return { output: `${said}. The card goes to ${target}. ${OVER}` };
  },
});
