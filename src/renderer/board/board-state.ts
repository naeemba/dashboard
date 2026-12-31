import {
  addCard,
  addComment,
  backlogColumnIndex,
  branchFrom,
  cardAt,
  columnNamed,
  isTitle,
  selectionOf,
  deleteCard,
  emptyBoard,
  hasSubtasks,
  listedColumn,
  pullRequestFrom,
  renameCard,
  setAssignee,
  setBranch,
  setMilestone,
  setNotes,
  setPullRequest,
  withoutEmptyUnlisted,
  withWrittenSettings,
  type Board,
  type Change,
  type Selection,
} from '../../shared/board/board';
import { placedBefore, sameBoard } from '../../shared/board/board-merge';
import { commentRefusal } from '../../shared/board/pull-request-line';
import { stampedChanges } from '../../shared/board/stamped-changes';
import { clampIndex } from '../../shared/app/clamp-index';
import type { EditableField } from './card-editor';

// One step back, held in memory. `d` deletes on a single keystroke, so there has to be a way back
// from a mis-hit; anything deeper is a feature nobody asked for. The selection is kept with the
// board so undo puts the cursor back where the mis-hit happened, not at the top of the column.
type Step = { board: Board; selection: Selection };

export type BoardState = {
  board: Board;
  selection: Selection;
  previous: Step | null;
  // Whether the change coming next is the app finishing something you already started, rather than a
  // keystroke with an undo step of its own. `n` sets it: adding the blank card and committing the
  // typed title are two changes that have to undo as one, so only the first spends the step.
  nextChangeIsAutomatic: boolean;
  // Whether these cards came from the file. A board starts as emptyBoard(), which looks exactly like a
  // project nobody has made a card in — so a read that fails leaves a screen saying there is nothing
  // here, and a screen the keys are live on is one `n` away from saving that nothing over the forty
  // cards still on disk. The notes page calls the same fact showsTheFile.
  showsTheFile: boolean;
};

export function initialBoardState(): BoardState {
  return {
    board: emptyBoard(),
    selection: { column: 0, card: 0 },
    previous: null,
    nextChangeIsAutomatic: false,
    // The lie is manufactured here — this empty board is not the project's — so this is where it owns up.
    showsTheFile: false,
  };
}

// Only a board that was shown the file may be written over it. Asked here rather than read off the
// field at each gesture, so the refusal and the sentence the status bar says about it cannot come apart.
function mayEdit(state: BoardState): boolean {
  return state.showsTheFile;
}

// The board is not taking anything at this moment: a box is open, a read is in flight and the board on
// screen is about to be replaced, or these cards never came from the file. Applying a gesture to any of
// those would be applying it to cards you are not looking at.
//
// The last two look like one fact and are not. `readInFlight` says a read has not landed, which a read
// that threw has — it finished. mayEdit outlives the read, and only a read that works can make it true.
// Collapse them and the first failed read goes live again.
export function boardIsBusy(state: BoardState, editing: boolean, readInFlight: boolean): boolean {
  return editing || !mayEdit(state) || readInFlight;
}

// The one bounce worth a sentence, out of the three above: these cards never came from the file and no
// read is on its way to bring them, so the board stays empty until you leave the screen and come back.
//
// The read in flight is why this is not simply `!mayEdit`. During the very first read both facts are
// true at once — nothing has been read yet, and a read is out — and a `n` typed into that gap would be
// told the board was never read a moment before the read lands and fills it.
export function isUnreadForGood(state: BoardState, readInFlight: boolean): boolean {
  return !mayEdit(state) && !readInFlight;
}

// Every operation in board.ts returns the same board object, unchanged, when it has nothing to do —
// moving the last card further down, deleting from an empty column. This hands back the same state
// object for those, so a no-op neither burns the undo step nor rewrites the file: a real change made
// just before it stays recoverable.
export function applyChange(state: BoardState, next: Change): BoardState {
  if (next.board === state.board) return state;
  return {
    ...state,
    ...withoutEmptied(next),
    previous: state.nextChangeIsAutomatic ? state.previous : { board: state.board, selection: state.selection },
    nextChangeIsAutomatic: false,
  };
}

// A change to the columns themselves. The selection goes to the column named, or stays on its card, wherever that
// card's column stands now.
export function applyColumns(state: BoardState, board: Board, column?: string): BoardState {
  const kept = keptSelection(state, board);
  const index = column === undefined ? kept.column : listedColumn(board, column);
  return applyChange(state, { board, selection: index === kept.column ? kept : { column: index, card: 0 } });
}

// An unlisted column goes in the change that empties it, not first in the save: main would answer the
// save with another board than it was sent, and reading that in loses the undo step.
function withoutEmptied(change: Change): Change {
  const { selection } = change;
  const board = withoutEmptyUnlisted(change.board);
  if (board === change.board) return change;
  const column = board.columns.indexOf(change.board.columns[selection.column]);
  if (column !== -1) return { board, selection: { column, card: selection.card } };
  return { board, selection: { column: clampIndex(selection.column, board.columns.length - 1), card: 0 } };
}

export function undoChange(state: BoardState): BoardState {
  if (state.previous === null) return state;
  const { selection } = state.previous;
  // A merge keeps the disk's settings for a column that has none, so an instruction written since would stay.
  const board = withWrittenSettings(state.previous.board);
  return { ...state, board: stampedChanges(state.board, board, new Date().toISOString()), selection, previous: null, nextChangeIsAutomatic: false };
}

// Under a milestone the board shows, the new card is planned for it, or it would leave the screen
// the moment its title is written.
export function addBlankCard(state: BoardState, id: string, milestone?: string): BoardState {
  const added = addCard(state.board, state.selection, id, '');
  const planned = milestone === undefined ? added : setMilestone(added.board, [id], milestone, added.selection);
  return { ...applyChange(state, planned), nextChangeIsAutomatic: true };
}

// Enter and Escape both commit: what you typed is what you meant. A card left with an empty title is
// dropped rather than kept as a blank row, which is the only way `n` can leave one behind. Opening a
// title and closing it unchanged is not a change at all — otherwise reading a card would spend the
// undo step that the move you just made is sitting in.
//
// A card with subtasks is the exception: blanking its title is two keystrokes with no confirmation,
// unlike `d`, and dropping the card would leave every subtask pointing at an id no longer on the
// board. So this hands the state back unchanged instead, and the title stays whatever it was.
export function commitTitle(state: BoardState, title: string): BoardState {
  const trimmed = title.trim();
  if (!isTitle(trimmed)) {
    if (hasSubtasks(state.board, state.selection)) return state;
    return applyChange(state, deleteCard(state.board, state.selection));
  }
  // Both sides trimmed: parseCard keeps a title exactly as it is written, so a hand-edited
  // `"title": "Ship it "` would otherwise never compare equal, and merely opening that card would spend
  // the undo step belonging to the move you made just before it.
  if (trimmed === cardAt(state.board, state.selection)?.title.trim()) return state;
  return applyChange(state, renameCard(state.board, state.selection, trimmed));
}

// Escape commits, because Enter is a newline in a description. An empty one is allowed and simply
// clears the card's notes — unlike a title, a card with no description is an ordinary card. Closing a
// description unchanged is not a change, for the same reason reading a title is not.
export function commitNotes(state: BoardState, notes: string): BoardState {
  // Trimmed for the comparison only. setNotes is what decides what a card's notes look like once
  // written, so the command line and this box cannot store the same text two ways.
  if (notes.trim() === cardAt(state.board, state.selection)?.notes.trim()) return state;
  return applyChange(state, setNotes(state.board, state.selection, notes));
}

// Escape commits, as with a description: Enter is a newline in a comment. Unlike the four above there
// is nothing to compare against — a comment is appended rather than replacing a field — so the no-op
// ruling is entirely addComment's: it hands back the same board for a blank body, and applyChange
// leaves the state alone for a board that did not move.
export function commitComment(state: BoardState, body: string): BoardState {
  if (commentRefusal(body) !== null) return state;
  return applyChange(state, addComment(state.board, state.selection, body));
}

// A board read from disk starts fresh: nothing on it can be undone back to what was in memory. The
// column is kept if the new board still has one there, since switching away and back should not
// jump you to the left-hand column.
export function loadBoard(state: BoardState, board: Board): BoardState {
  return {
    board,
    selection: { column: clampIndex(state.selection.column, board.columns.length - 1), card: 0 },
    previous: null,
    nextChangeIsAutomatic: false,
    // This board is the file's. Every other way a state is built spreads one of these, so a read is the
    // only thing that can make it true and no failure path has to remember to leave it false.
    showsTheFile: true,
  };
}

// The same board arriving from disk while you are looking at it, because something else wrote the
// file — the command line, or a hand edit. Unlike loadBoard this keeps the selection on the card it
// was on, wherever that card has moved to: an agent setting a pull request number on its own card
// must not slide your cursor to the top of a column while you are reading.
//
// A card that is no longer on the board leaves the selection where it was sitting, clamped, which is
// the same place the next card up has moved into.
export function reloadBoard(state: BoardState, board: Board): BoardState {
  // Put on before the comparison, or the file, which never holds a card without a title, always looks changed.
  const next = withCardBeingNamed(state, board);
  // A read can find what is on screen already: only a mark changed, or this board's own save came back, with
  // the types the write filled in.
  if (sameBoard(withWrittenSettings(state.board), withWrittenSettings(next))) return { ...state, board: next, showsTheFile: true };
  // Everything but the selection is an arrival's ruling, including losing the undo step: the board in
  // front of you is not the one that step was taken from any more.
  const loaded = { ...loadBoard(state, next), selection: keptSelection(state, next) };
  if (next === board) return loaded;
  // A new card's step is taken again from the board as read, so undo takes the card off whole and never
  // stops at it without a title.
  return { ...loaded, previous: { board, selection: keptSelection(state, board) }, nextChangeIsAutomatic: true };
}

// The board as read with the card `n` just added put back at the foot of its column, or the same board when no
// card is waiting for its title. The column may have another name by now; if it is gone, the card goes where one
// nobody placed does.
function withCardBeingNamed(state: BoardState, board: Board): Board {
  const card = cardAt(state.board, state.selection);
  if (card === undefined || isTitle(card.title)) return board;
  const sameColumn = columnNamed(board, placedBefore(state.board, board).get(card.id)?.column ?? '');
  const column = sameColumn === -1 ? backlogColumnIndex(board) : sameColumn;
  return { ...board, columns: board.columns.map((each, index) => (index === column ? { ...each, cards: [...each.cards, card] } : each)) };
}

// The selected card's place on another board, or the nearest there is to where the selection stood.
function keptSelection(state: BoardState, board: Board): Selection {
  const selected = cardAt(state.board, state.selection);
  const moved = selected === undefined ? null : selectionOf(board, selected.id);
  const column = clampIndex(state.selection.column, board.columns.length - 1);
  return moved ?? { column, card: clampIndex(state.selection.card, board.columns[column].cards.length - 1) };
}

// Enter and Escape both commit, as with a title. An empty box means the card has no branch, which is
// an ordinary state for a card — so it clears the field rather than refusing.
export function commitBranch(state: BoardState, branch: string): BoardState {
  const next = branchFrom(branch);
  if ((next ?? '') === (cardAt(state.board, state.selection)?.branch ?? '')) return state;
  return applyChange(state, setBranch(state.board, state.selection, next));
}

// An empty box clears the number, the same as a branch. Anything else that is not a pull request
// number leaves the card as it was; the view shows pullRequestFrom's refusal for the same text.
export function commitPullRequest(state: BoardState, text: string): BoardState {
  const current = cardAt(state.board, state.selection)?.pullRequest;
  const read = pullRequestFrom(text);
  if ('refused' in read || read.pullRequest === current) return state;
  return applyChange(state, setPullRequest(state.board, state.selection, read.pullRequest));
}

// The person working the card, typed by hand: the branch's rule, an empty box clears it. The agent is
// left as it is, the way `board set --assignee` leaves it.
export function commitAssignee(state: BoardState, assignee: string): BoardState {
  const next = branchFrom(assignee);
  if ((next ?? '') === (cardAt(state.board, state.selection)?.assignee ?? '')) return state;
  return applyChange(state, setAssignee(state.board, state.selection, next));
}

// Which commit rule each field ends on. Every one of them hands back the same state when nothing
// changed, which is what keeps opening a field and closing it from spending the undo step.
export const COMMITS: Record<EditableField, (state: BoardState, value: string) => BoardState> = {
  title: commitTitle,
  notes: commitNotes,
  comment: commitComment,
  branch: commitBranch,
  pullRequest: commitPullRequest,
  assignee: commitAssignee,
};
