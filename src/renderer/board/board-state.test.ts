import { describe, expect, it } from 'vitest';
import { DEFAULT_PRIORITY, cardAt, deleteCard, dropCard, newColumn, renameCard, unlistedColumn, type Board, type Selection } from '../../shared/board/board';
import {
  addBlankCard,
  applyAutomaticChange,
  applyChange,
  applyColumns,
  boardIsBusy,
  commitAssignee,
  commitBranch,
  commitComment,
  commitNotes,
  commitPullRequest,
  commitTitle,
  initialBoardState,
  isUnreadForGood,
  loadBoard,
  reloadBoard,
  undoChange,
  type BoardState,
} from './board-state';
import { rebaseBoardChange } from '../../shared/board/board-merge';
import { withColumnAdded, withColumnPlaced, withoutColumn } from '../../shared/board/column-changes';
import { board } from '../../shared/board/test-board';

function state(next: Board, selection: Selection): BoardState {
  return { ...initialBoardState(), board: next, selection };
}

function titles(next: BoardState): string[][] {
  return next.board.columns.map((column) => column.cards.map((card) => card.title));
}

describe('applyChange', () => {
  const start = state(board(['a', 'b'], []), { column: 0, card: 1 });

  it('keeps the board it replaces as the undo step', () => {
    const next = applyChange(start, deleteCard(start.board, start.selection));
    expect(titles(next)).toEqual([['a'], []]);
    expect(next.previous).toEqual({ board: start.board, selection: start.selection });
  });

  // Without this, pressing `d` on an empty column throws away the undo step for the move made a
  // second earlier — silently, since nothing on screen changes.
  it('hands back the same state when the operation did nothing', () => {
    const empty = state(board(['a'], []), { column: 1, card: 0 });
    expect(applyChange(empty, deleteCard(empty.board, empty.selection))).toBe(empty);
  });
});

describe('applyColumns', () => {
  const start = state(board([], ['a', 'b'], []), { column: 1, card: 1 });

  it('keeps the selection on its card when its column moves or one before it goes, in one undo step', () => {
    const placed = applyColumns(start, withColumnPlaced(start.board, 'Column 1', ''), 'Column 1');
    expect(placed.selection).toEqual({ column: 0, card: 1 });
    expect(applyColumns(start, withoutColumn(start.board, 'Column 0')).selection).toEqual({ column: 0, card: 1 });
    expect(undoChange(placed)).toMatchObject({ selection: start.selection, board: { columns: [{ name: 'Column 0' }, { name: 'Column 1' }, { name: 'Column 2' }] } });
  });

  it('goes to a column just added, and to the last one when an empty last one goes', () => {
    expect(applyColumns(start, withColumnAdded(start.board, 'Ideas', 'Column 1'), 'Ideas').selection).toEqual({ column: 2, card: 0 });
    const last = state(start.board, { column: 2, card: 0 });
    expect(applyColumns(last, withoutColumn(start.board, 'Column 2')).selection).toEqual({ column: 1, card: 0 });
  });
});

// The ship's move-back. Without this, `u` after a ship that worked puts the card back into Ship and
// writes it there — a shipped card in Ship on main, which is the one state the design forbids, one
// keystroke away.
describe('applyAutomaticChange', () => {
  const start = state(board(['a'], []), { column: 0, card: 0 });

  it('moves the board without spending the undo step', () => {
    const shipped = applyChange(start, dropCard(start.board, start.selection, 1, 0));
    expect(titles(shipped)).toEqual([[], ['a']]);
    const back = applyAutomaticChange(shipped, dropCard(shipped.board, shipped.selection, 0, 0));
    expect(titles(back)).toEqual([['a'], []]);
    // The step the user's own move left, not the board with the card in the second column.
    expect(back.previous).toBe(shipped.previous);
  });

  // So `u` right after a ship that worked does nothing visible: the board is already where the step
  // points, rather than being dragged back into the column the card was shipped from.
  it('leaves undo pointing at the board the card is already on', () => {
    const shipped = applyChange(start, dropCard(start.board, start.selection, 1, 0));
    const back = applyAutomaticChange(shipped, dropCard(shipped.board, shipped.selection, 0, 0));
    expect(titles(undoChange(back))).toEqual([['a'], []]);
  });

  it('hands back the same state when the operation did nothing', () => {
    expect(applyAutomaticChange(start, dropCard(start.board, start.selection, -1, 0))).toBe(start);
  });
});

describe('a change that empties a column off the board', () => {
  const [listed, old, older] = board(['a'], ['b'], ['c']).columns;
  const start = state({ columns: [listed, unlistedColumn('Old', old.cards), unlistedColumn('Older', older.cards)] }, { column: 1, card: 0 });

  // rebaseBoardChange handing back the very board sent is what keeps the screen from reading the file again.
  it('takes the column off itself, so the save has nothing to drop and undo puts the card back', () => {
    const moved = applyChange(start, dropCard(start.board, start.selection, 0, 0));
    expect(moved.board.columns.map((column) => column.name)).toEqual(['Column 0', 'Older']);
    expect(rebaseBoardChange(start.board, moved.board, start.board)).toBe(moved.board);
    const undone = undoChange(moved);
    expect(rebaseBoardChange(moved.board, undone.board, moved.board)).toBe(undone.board);
    expect(undone.selection).toEqual(start.selection);
  });

  it('keeps the selection on the card it moved, or on a column still there', () => {
    const moved = applyChange(start, dropCard(start.board, start.selection, 2, 1));
    expect(moved.selection).toEqual({ column: 1, card: 1 });
    expect(cardAt(moved.board, moved.selection)?.id).toBe('b');
    const last = state(start.board, { column: 2, card: 0 });
    expect(applyChange(last, deleteCard(last.board, last.selection)).selection).toEqual({ column: 1, card: 0 });
  });
});

describe('undoChange', () => {
  it('puts the board and the cursor back where the mis-hit happened', () => {
    const start = state(board(['a', 'b', 'c', 'd']), { column: 0, card: 3 });
    const undone = undoChange(applyChange(start, deleteCard(start.board, start.selection)));
    expect(titles(undone)).toEqual([['a', 'b', 'c', 'd']]);
    expect(undone.selection).toEqual({ column: 0, card: 3 });
  });

  // One step, not a history: a second `u` must not walk further back.
  it('does nothing twice, or with nothing to undo', () => {
    const start = state(board(['a', 'b']), { column: 0, card: 0 });
    expect(undoChange(start)).toBe(start);
    const undone = undoChange(applyChange(start, deleteCard(start.board, start.selection)));
    expect(undoChange(undone)).toBe(undone);
  });

  it('takes away the instruction written to a column that had no settings', () => {
    const start = state({ columns: [newColumn('QA', [])] }, { column: 0, card: 0 });
    const written: Board = { columns: [newColumn('QA', [], { type: 'in progress', instruction: '/qa' })] };
    const changed = applyChange(start, { board: written, selection: start.selection });
    // A card came in on disk since, so the undo is merged with the disk rather than written whole.
    const onDisk: Board = { columns: [{ ...written.columns[0], cards: board(['a']).columns[0].cards }] };
    const saved = rebaseBoardChange(changed.board, undoChange(changed).board, onDisk);
    expect(saved.columns[0].instruction).toBeUndefined();
  });
});

describe('addBlankCard', () => {
  // `n` then typing a title is two changes that must undo as one: `u` after it leaves no blank card
  // behind, and puts back the board from before `n`.
  it('undoes as one step together with the title that follows', () => {
    const start = state(board(['a'], []), { column: 1, card: 0 });
    const added = addBlankCard(start, 'new-id');
    const named = commitTitle(added, 'Fix the resize race');
    expect(titles(named)).toEqual([['a'], ['Fix the resize race']]);
    expect(titles(undoChange(named))).toEqual([['a'], []]);
  });

  // The ship's move-back landing between `n` and Enter. Before this, the automatic change cleared the
  // flag, so Enter spent a step of its own and `u` left the just-named card sitting in the column
  // instead of putting back the board from before `n`.
  it('stays one step when an automatic change lands while the title box is open', () => {
    const start = state(board(['a'], []), { column: 1, card: 0 });
    const added = addBlankCard(start, 'new-id');
    // The selection stays on the card whose box is open; board-view.ts is what holds it there.
    const shipped = applyAutomaticChange(added, {
      board: renameCard(added.board, { column: 0, card: 0 }, 'a moved').board,
      selection: added.selection,
    });
    const named = commitTitle(shipped, 'Fix the resize race');
    expect(titles(named)).toEqual([['a moved'], ['Fix the resize race']]);
    const undone = undoChange(named);
    expect(undone.board.columns.flatMap((column) => column.cards.map((card) => card.title)))
      .not.toContain('Fix the resize race');
  });

  // Escape with nothing typed: the card that `n` added goes away rather than sitting there blank.
  it('drops the card again when the title is left empty', () => {
    const start = state(board([]), { column: 0, card: 0 });
    expect(titles(commitTitle(addBlankCard(start, 'new-id'), '   '))).toEqual([[]]);
  });
  it('plans the card for the milestone shown', () => {
    const start = state(board(['a'], []), { column: 1, card: 0 });
    const named = commitTitle(addBlankCard(start, 'new-id', 'v3/beta'), 'Fix it');
    expect(cardAt(named.board, named.selection)?.milestone).toBe('v3/beta');
    expect(titles(undoChange(named))).toEqual([['a'], []]);
  });
});

describe('commitTitle', () => {
  const start = state(board(['a', 'b']), { column: 0, card: 1 });

  it('renames the selected card', () => {
    expect(titles(commitTitle(start, '  renamed  '))).toEqual([['a', 'renamed']]);
  });

  it('deletes a card whose title is blank', () => {
    expect(titles(commitTitle(start, ''))).toEqual([['a']]);
  });

  // Blanking the title of a card with subtasks would orphan them, and unlike `d` there was never a
  // confirmation for it — so the keystroke costs nothing rather than stranding the family.
  it('keeps a card with subtasks when its title is blanked', () => {
    const withChild: Board = {
      columns: [newColumn('Column 0', [
        { id: 'a', title: 'a', notes: '', priority: DEFAULT_PRIORITY, parent: null },
        { id: 'child', title: 'child', notes: '', priority: DEFAULT_PRIORITY, parent: 'a' },
      ])],
    };
    const parentSelected = state(withChild, { column: 0, card: 0 });
    expect(commitTitle(parentSelected, '')).toBe(parentSelected);
  });

  // Opening a title to read it and pressing Escape must not spend the undo step on the move made
  // just before it — renameCard builds a fresh board even when the text is identical.
  it('is not a change when the title comes back unchanged', () => {
    const moved = applyChange(start, dropCard(start.board, start.selection, start.selection.column, start.selection.card - 1));
    const same = commitTitle(moved, 'b');
    expect(same).toBe(moved);
    expect(titles(undoChange(same))).toEqual([['a', 'b']]);
  });
});

// parseCard keeps a title and a description exactly as they are written, so a card hand-edited (or
// written by an agent) with trailing whitespace is the case both commits have to compare against.
describe('untrimmed text already on the card', () => {
  const written: Board = {
    columns: [newColumn('Todo', [
      { id: 'a', title: 'a', notes: '', priority: DEFAULT_PRIORITY, parent: null },
      { id: 'b', title: 'b ', notes: 'Check the logs\n', priority: DEFAULT_PRIORITY, parent: null },
    ])],
  };
  const selection: Selection = { column: 0, card: 1 };
  const moved = applyChange(state(written, selection), dropCard(written, selection, selection.column, selection.card - 1));

  // Move a card, press `e` to read its description, Escape straight back out: without the trim the
  // file is rewritten and `u` no longer undoes the move.
  it('opening and closing an untrimmed description is not a change', () => {
    expect(commitNotes(moved, 'Check the logs')).toBe(moved);
  });

  it('opening and closing an untrimmed title is not a change', () => {
    expect(commitTitle(moved, 'b')).toBe(moved);
  });
});

describe('loadBoard', () => {
  it('clears the undo step and keeps the column when the new board still has one', () => {
    const start = applyChange(
      state(board(['a'], ['b'], ['c']), { column: 2, card: 0 }),
      renameCard(board(['a'], ['b'], ['c']), { column: 2, card: 0 }, 'z'),
    );
    const loaded = loadBoard(start, board(['x'], ['y'], ['z']));
    expect(loaded.selection).toEqual({ column: 2, card: 0 });
    expect(loaded.previous).toBeNull();
  });

  it('pulls the selection back onto a board with fewer columns', () => {
    const start = state(board(['a'], ['b'], ['c']), { column: 2, card: 4 });
    expect(loadBoard(start, board(['x'])).selection).toEqual({ column: 0, card: 0 });
  });
});

// The rule the board's keys hang off: a board nobody read is not this project's, so nothing may be
// saved over it. The two states are indistinguishable by their cards — both are empty — so this is
// the only thing that tells them apart.
describe('showsTheFile', () => {
  it('is false on the board the screen starts on, which no read has filled', () => {
    expect(initialBoardState().showsTheFile).toBe(false);
  });

  it('is true once a read has landed', () => {
    expect(loadBoard(initialBoardState(), board(['a'])).showsTheFile).toBe(true);
    expect(reloadBoard(initialBoardState(), board(['a'])).showsTheFile).toBe(true);
  });

  // A read that works on an empty project still makes the board the project's own, or the keys would
  // stay dead on every project nobody has made a card in yet.
  it('is true after a read of a project with no cards', () => {
    expect(loadBoard(initialBoardState(), board([])).showsTheFile).toBe(true);
  });

  // Every other way a state is built carries it, so an edit or an undo cannot quietly hand the keys
  // back to a board nobody read — nor take them away from one that was.
  it('survives a change and an undo', () => {
    const read = loadBoard(initialBoardState(), board(['a'], []));
    const moved = applyChange(read, dropCard(read.board, read.selection, read.selection.column + 1, read.selection.card));
    expect(moved.showsTheFile).toBe(true);
    expect(undoChange(moved).showsTheFile).toBe(true);
    expect(addBlankCard(read, 'new').showsTheFile).toBe(true);
  });
});

// What the flag is for. Without this, dropping the middle term of boardIsBusy is a tidy that passes
// every test above and hands the keys back to a board nobody read.
describe('boardIsBusy', () => {
  const read = loadBoard(initialBoardState(), board(['a']));

  it('is busy on a board no read has filled, with nothing else going on', () => {
    expect(boardIsBusy(initialBoardState(), false, false)).toBe(true);
  });

  // A read that threw is not in flight — it finished — so the read flag alone cannot stand in for it.
  it('is not busy on a board a read filled, with nothing else going on', () => {
    expect(boardIsBusy(read, false, false)).toBe(false);
  });

  it('is busy while a box is open or a read is in flight', () => {
    expect(boardIsBusy(read, true, false)).toBe(true);
    expect(boardIsBusy(read, false, true)).toBe(true);
  });
});

// The sentence the status bar says, which is narrower than the bounce: the first read makes both of
// boardIsBusy's last two terms true at once, and saying the board was never read while the read that
// fills it is still out sends you off a screen that was about to work.
describe('isUnreadForGood', () => {
  it('says nothing while the first read is still out', () => {
    expect(isUnreadForGood(initialBoardState(), true)).toBe(false);
  });

  it('speaks up once that read has come back empty-handed', () => {
    expect(isUnreadForGood(initialBoardState(), false)).toBe(true);
  });

  it('says nothing about a board a read filled', () => {
    expect(isUnreadForGood(loadBoard(initialBoardState(), board(['a'])), false)).toBe(false);
  });
});

describe('commitBranch', () => {
  const first = { column: 0, card: 0 };

  it('puts the branch on the card', () => {
    const next = commitBranch(state(board(['a']), first), '  fix-the-picker ');
    expect(next.board.columns[0].cards[0].branch).toBe('fix-the-picker');
  });

  // A card with no branch is an ordinary card, so an empty box clears it rather than refusing.
  it('clears the branch when the box is emptied', () => {
    const start = commitBranch(state(board(['a']), first), 'fix-the-picker');
    expect(commitBranch(start, '').board.columns[0].cards[0].branch).toBe(undefined);
  });

  // Opening a field and closing it unchanged must not spend the undo step belonging to the move you
  // made just before it.
  it('is not a change when the branch is what it already was', () => {
    const start = commitBranch(state(board(['a']), first), 'fix-the-picker');
    expect(commitBranch(start, ' fix-the-picker ')).toBe(start);
    // Identity, not equality: the point is that no undo step was spent, and a freshly built copy of
    // the same board would have spent one.
    const branchless = state(board(['a']), first);
    expect(commitBranch(branchless, '')).toBe(branchless);
  });
});

describe('commitAssignee', () => {
  const first = { column: 0, card: 0 };

  it('puts the person on the card, clears them on an empty box, and is no change when they are the same', () => {
    const named = commitAssignee(state(board(['a']), first), ' naeemba ');
    expect(named.board.columns[0].cards[0].assignee).toBe('naeemba');
    expect(commitAssignee(named, 'naeemba')).toBe(named);
    expect(commitAssignee(named, '').board.columns[0].cards[0].assignee).toBe(undefined);
    const nobody = state(board(['a']), first);
    expect(commitAssignee(nobody, ' ')).toBe(nobody);
  });
});

describe('commitPullRequest', () => {
  const first = { column: 0, card: 0 };

  it('reads a number written with or without the hash', () => {
    expect(commitPullRequest(state(board(['a']), first), '#14').board.columns[0].cards[0].pullRequest).toBe(14);
    expect(commitPullRequest(state(board(['a']), first), '14').board.columns[0].cards[0].pullRequest).toBe(14);
  });

  // The card keeps the number it had. board-view says so on the same condition.
  it('refuses anything that is not a pull request number', () => {
    const start = commitPullRequest(state(board(['a']), first), '14');
    expect(commitPullRequest(start, 'fourteen')).toBe(start);
    expect(start.board.columns[0].cards[0].pullRequest).toBe(14);
  });

  it('leaves the card alone when the number typed is the one it has', () => {
    const start = commitPullRequest(state(board(['a']), first), '14');
    expect(commitPullRequest(start, '#14')).toBe(start);
  });

  it('clears the number when the box is emptied', () => {
    const start = commitPullRequest(state(board(['a']), first), '14');
    expect(commitPullRequest(start, '  ').board.columns[0].cards[0].pullRequest).toBe(undefined);
  });

  it('is not a change when the number is what it already was', () => {
    const start = commitPullRequest(state(board(['a']), first), '14');
    expect(commitPullRequest(start, '#14')).toBe(start);
  });
});

describe('reloadBoard', () => {
  // The file changed underneath you because something else wrote it — the command line moving a
  // card, or a hand edit. Your cursor stays on the card it was on, wherever that card has gone.
  it('follows the selected card to its new column', () => {
    const start = state(board(['a', 'b'], []), { column: 0, card: 1 });
    const next = reloadBoard(start, board(['a'], ['b']));
    expect(cardAt(next.board, next.selection)?.id).toBe('b');
  });

  it('keeps the selection where it is when the card is gone', () => {
    const start = state(board(['a', 'b'], []), { column: 0, card: 1 });
    expect(reloadBoard(start, board(['a'], [])).selection).toEqual({ column: 0, card: 0 });
  });

  // Which is the case an open box has to survive: the row is kept, so the card under the selection
  // is now the next one down. board-view.ts asks exactly this — is the card the selection landed on
  // still the one the box was opened on — and throws the box away when it is not, rather than
  // drawing it on the neighbour with your text still in it.
  it('lands the selection on a different card when the one it was on is dropped', () => {
    const start = state(board(['a', 'b', 'c'], []), { column: 0, card: 0 });
    const next = reloadBoard(start, board(['b', 'c'], []));
    expect(cardAt(next.board, next.selection)?.id).toBe('b');
  });

  it('throws away the undo step, which belongs to a board that is gone', () => {
    const start = state(board(['a'], []), { column: 0, card: 0 });
    const edited = applyChange(start, renameCard(start.board, start.selection, 'changed'));
    expect(edited.previous).not.toBe(null);
    expect(reloadBoard(edited, board(['a'], [])).previous).toBe(null);
  });

  it('keeps the undo step when the board read is the one on screen', () => {
    const start = state(board(['a'], []), { column: 0, card: 0 });
    const edited = applyChange(start, renameCard(start.board, start.selection, 'changed'));
    expect(titles(undoChange(reloadBoard(edited, structuredClone(edited.board))))).toEqual([['a'], []]);
  });

  it('keeps the undo step when the save only gave the columns their types', () => {
    const start = state({ columns: [newColumn('Todo', board(['a']).columns[0].cards)] }, { column: 0, card: 0 });
    const edited = applyChange(start, renameCard(start.board, start.selection, 'changed'));
    const read: Board = { columns: edited.board.columns.map(({ name, type, cards }) => newColumn(name, cards, { type })) };
    const next = reloadBoard(edited, read);
    expect(next.board).toEqual(read);
    expect(titles(undoChange(next))).toEqual([['a']]);
  });
});

describe('commitComment', () => {
  const first: Selection = { column: 0, card: 0 };
  const start = state(board(['a']), first);

  it('appends what was typed and leaves the box to be undone in one press', () => {
    const commented = commitComment(start, 'found it');
    expect(cardAt(commented.board, first)?.comments?.map((comment) => comment.body)).toEqual(['found it']);
    expect(cardAt(undoChange(commented).board, first)?.comments).toBeUndefined();
  });

  // Press `c`, change your mind, press Escape: the box commits, and an empty comment is nothing to
  // say. Writing one would spend the undo step belonging to the move you made just before it.
  it('opening the box and closing it empty is not a change', () => {
    expect(commitComment(start, '  \n ')).toBe(start);
  });

  it('takes no line that reads as the app\'s own about a pull request', () => {
    expect(commitComment(start, ' Pull request #12 merged into the wrong branch')).toBe(start);
    expect(commitComment(start, 'Note: pull request #12 merged into the wrong branch')).not.toBe(start);
  });
});
