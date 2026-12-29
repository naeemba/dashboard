import { columnNamed, columnProblem, isColumnNamed, moveCardById, selectionOf, spelledIn, unlistedColumn, type Board } from '../../../shared/board/board';
import { columnEntry, isMoveSource, type MoveSource } from '../../../shared/board/column-entry';
import type { CardMoveResult, Refused } from '../../../shared/app/bridge';
import { brokenFilesRefusal, runBoardCommand } from '../../board/board-cli';
import { action, isNeedless, isRefused, needless, type CardIdPorts } from '../action';
import type { ReturnTo } from '../../workers/pane-pool';
import { whileAsked, type Asking } from './asking';
import { askedFromInput, cardInput, type CardInput } from './card-input';
import { workedByOtherRefusal } from './ship';

// `from` is the column the screen's own move took the card out of, which the board read here no longer
// shows: the screen saves its move before it asks.
export type CardMoveInput = CardInput & { column: string; source: MoveSource; from?: string; askedFrom: string | null };

export type CardMovePorts = CardIdPorts & {
  // The project's board, without salvage: a move is committed, so a card file that does not parse is
  // refused rather than set aside (readBoard says why).
  read(projectPath: string): { board: Board; brokenFiles: string[] };
  // `source` says whose write it is, for the move log: only the command's are made outside the app.
  // The write goes to origin behind it, through the board's git sync.
  write(projectPath: string, board: Board, source: MoveSource): void;
  // Settles once every board write to the project so far is on origin, or could not be.
  published(projectPath: string): Promise<void>;
  // Whether the folder is a project's own board, not a worktree's or the manager's.
  projectBoard(projectPath: string): boolean;
  autoLoop(): boolean;
  // The project's git user.name: who this Dashboard is on the board, or undefined.
  person(projectPath: string): Promise<string | undefined>;
  // Each with the move that started it, for a withdrawal from the pane pool's queue to undo, and the
  // folder a `board move` ran in, whose main the start tells.
  ship(input: CardInput & { returnTo: ReturnTo | null; askedFrom: string | null }): Promise<{ output: string } | Refused>;
  review(input: CardInput & { returnTo: ReturnTo | null; askedFrom: string | null; source: MoveSource }): Promise<{ output: string } | Refused>;
  // An agent on the instruction of the column the card is in.
  run(input: CardInput & { column: string; returnTo: ReturnTo | null; askedFrom: string | null; source: MoveSource }): Promise<{ output: string } | Refused>;
  // Why no command moves the card while its run is on, or null (column-runs.ts).
  holdsFromCommand(id: string): string | null;
  // Held for the whole move: the card is in its new column before its run is asked for, and card.run would run
  // the column too.
  asking: Asking;
};

// Every move of a card between columns, from the board, `dashboard board move` and the review sweep:
// the move written, then whatever column-entry.ts says entering that column starts.
//
// A move into the column the card is already in writes nothing and still runs the entry. That is the
// screen's case — it has written its own move already and asks for the rest — and it is how a ship that
// stopped part way is picked up again, or a review loop started for a card waiting in Review. A column's
// own instruction is the exception: only a card that came from another column has entered it.
//
// So the screen's move is never made here, only undone for a ship refused as another person's card. A
// card the screen asks about that is no longer in that column was moved on by a later keystroke whose
// save landed first, and moving it back would undo that keystroke and start a ship or a review for a
// column the person has left.
export const cardMove = action<CardMovePorts, CardMoveInput, CardMoveResult>('card.move', {
  words: ['id', 'column'],
  cardIds: ['id'],
  input(raw) {
    const card = cardInput(raw);
    if (isRefused(card)) return card;
    const { column, source, from } = raw;
    if (typeof column !== 'string' || column.trim() === '') return { refused: 'move needs a card id and a column' };
    if (!isMoveSource(source)) return { refused: 'a move needs a source' };
    if (from !== undefined && typeof from !== 'string') return { refused: 'a move\'s from must be a column name' };
    return { ...card, column, source, from, askedFrom: askedFromInput(raw) };
  },
  run: (ports, input) => whileAsked(ports.asking, input.id, () => moveAndStart(ports, input)),
});

async function moveAndStart(ports: CardMovePorts, { projectPath, id, column, source, from, askedFrom }: CardMoveInput): Promise<CardMoveResult | Refused> {
  // Asked before the read, so the read and the write below stay one synchronous stretch: a board write
  // landing while git answered would otherwise be overwritten with the cards read before it.
  const person = await ports.person(projectPath);
  const { board, brokenFiles } = ports.read(projectPath);
  if (brokenFiles.length > 0) return { refused: brokenFilesRefusal(brokenFiles) };
  if (source === 'user' && movedOn(board, id, column)) return { output: `card ${id} has moved on from ${column}`, ran: 'nothing', started: '' };
  const held = source === 'command' ? ports.holdsFromCommand(id) : null;
  if (held !== null) return { refused: held };
  const moved = runBoardCommand(board, ['move', id, column]);
  if (!moved.ok) return { refused: moved.message };
  const target = columnNamed(board, column);
  const back = returnTo(board, id, column, from ?? null);
  const starts = columnEntry({
    column: board.columns[target],
    source,
    autoLoop: ports.autoLoop(),
    projectBoard: ports.projectBoard(projectPath),
  });
  const entry = starts === 'run' && back === null ? 'nothing' : starts;
  // Another person's card is refused before the move is written: the move itself is what changes it
  // under them on the shared board. The screen's own move to Ship is already saved, so it goes back,
  // last in the column it came from: the row it was dragged from is not restored.
  const other = entry === 'ship' ? workedByOtherRefusal(board, id, back?.from ?? null, person) : null;
  if (other !== null) {
    const undone = back === null || moved.board !== null ? null : movedBack(board, id, back.from);
    if (undone !== null) ports.write(projectPath, undone, source);
    return { refused: other };
  }
  if (moved.board !== null) ports.write(projectPath, moved.board, source);
  if (entry === 'nothing') return { output: moved.output, ran: entry, started: '' };
  // What the column is to do cannot be told until its settings are mended (board-decision-21).
  const problem = columnProblem(board, target);
  if (problem !== null) return { refused: `${moved.output}; nothing started: ${problem}` };
  // A ship cuts its branch off origin, so the Ship move is on origin first, the screen's own save of it
  // included: the worktree's board then shows the card where main has it. The ship itself writes no
  // board on the branch (ship-decision-3).
  await ports.published(projectPath);
  const work = { projectPath, id, returnTo: back, askedFrom };
  const started = await (
    entry === 'run' && back !== null ? ports.run({ ...work, column: back.into, source })
      : entry === 'ship' ? ports.ship(work)
        : ports.review({ ...work, source }));
  // The move stays written: a card refused a ship or a review is still where it was put, and the
  // refusal says why nothing started there.
  if (isRefused(started)) {
    const refused = `${moved.output}; ${started.refused}`;
    return isNeedless(started) ? needless(refused) : { refused };
  }
  return { output: `${moved.output}\n${started.output}`, ran: entry, started: started.output };
}

// A card on the board that is not in the named column. An unknown card or column is not this:
// runBoardCommand refuses those with its own words.
function movedOn(board: Board, id: string, column: string): boolean {
  const at = selectionOf(board, id);
  const named = columnNamed(board, column);
  return at !== null && named !== -1 && at.column !== named;
}

// The move a withdrawal undoes: the column the card was in before this move and the one it entered.
// A card already there was moved by the screen, which says where from; with no other column named, as
// for `s` pressed on a card where it stands, or a card not on the board, there is nothing to undo. The
// one it came from can be gone from the board read here: an unlisted column goes with its last card.
function returnTo(board: Board, id: string, column: string, from: string | null): ReturnTo | null {
  const at = selectionOf(board, id);
  const into = columnNamed(board, column);
  if (at === null || into === -1) return null;
  const names = board.columns.map((each) => each.name);
  const before = at.column === into && from !== null ? spelledIn(names, from) : names[at.column];
  return isColumnNamed(names[into], before) ? null : { from: before, into: names[into] };
}

// The card last in the column it came from, which is shown again, unlisted, when that move emptied it.
function movedBack(board: Board, id: string, from: string): Board | null {
  const at = columnNamed(board, from);
  if (at !== -1) return moveCardById(board, id, at);
  return moveCardById({ ...board, columns: [...board.columns, unlistedColumn(from, [])] }, id, board.columns.length);
}
