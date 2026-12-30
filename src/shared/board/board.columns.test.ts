import { describe, expect, it } from 'vitest';
import {
  BACKLOG_COLUMN,
  REVIEW_COLUMN,
  SHIP_COLUMN,
  backlogColumnIndex,
  cardsInReview,
  columnProblem,
  deleteCard,
  dropCard,
  isFinishedColumn,
  isPullRequestUnclear,
  isWaitingColumn,
  moveCardById,
  moveCardToColumn,
  renameCard,
  returnFromShip,
  reviewColumnIndex,
  reviewsByName,
  selectionOf,
  shipColumnIndex,
  shipHome,
  unlistedColumn,
  withoutEmptyShipColumn,
  withoutEmptyUnlisted,
  type Board,
  type ShipHome,
  newColumn,
} from './board';
import { board, formerBoard, titles } from './test-board';

describe('the Ship column', () => {
  it('sits just right of Todo on a board of the former columns', () => {
    expect(formerBoard().columns.map((column) => column.name))
      .toEqual([BACKLOG_COLUMN, 'Todo', SHIP_COLUMN, 'Doing', REVIEW_COLUMN, 'Done', 'Cancelled']);
  });

  it('finds Ship whatever case it is written in', () => {
    expect(shipColumnIndex(formerBoard())).toBe(2);
    expect(shipColumnIndex({ columns: [newColumn('ship', [])] })).toBe(0);
    expect(shipColumnIndex({ columns: [newColumn('Todo', [])] })).toBe(-1);
  });
});

describe('withoutEmptyShipColumn', () => {
  it('takes an empty Ship out, leaving the other columns in their order', () => {
    expect(withoutEmptyShipColumn(formerBoard()).columns.map((column) => column.name))
      .toEqual([BACKLOG_COLUMN, 'Todo', 'Doing', REVIEW_COLUMN, 'Done', 'Cancelled']);
  });

  // Taking the column would take the cards in it, and those are somebody's cards.
  it('keeps a Ship column that has cards in it', () => {
    const handWritten = { columns: [newColumn('Todo', []), board(['written by hand']).columns[0]] };
    handWritten.columns[1].name = SHIP_COLUMN;
    expect(withoutEmptyShipColumn(handWritten)).toBe(handWritten);
  });

  it('hands back the same board when there is no Ship to take', () => {
    const board = { columns: [newColumn('Todo', [])] };
    expect(withoutEmptyShipColumn(board)).toBe(board);
  });
});

describe('the Review column', () => {
  it('is fifth from the left on a board of the former columns', () => {
    expect(reviewColumnIndex(formerBoard())).toBe(4);
  });

  it('finds Review whatever case it is written in', () => {
    expect(reviewColumnIndex({ columns: [newColumn('review', [])] })).toBe(0);
    expect(reviewColumnIndex({ columns: [newColumn('Todo', [])] })).toBe(-1);
  });

  it('has no cards waiting for the app\'s own review once it has an instruction', () => {
    const cards = board(['a']).columns[0].cards;
    expect(cardsInReview({ columns: [newColumn('Review', cards)] })).toEqual(cards);
    expect(cardsInReview({ columns: [newColumn('Review', cards, { type: 'in progress', instruction: '/review' })] })).toEqual([]);
  });

  it('is in review by the setting whatever the column\'s name, and gets the app\'s own review only by the name', () => {
    const cards = board(['a']).columns[0].cards;
    const opened = (name: string) => ({ columns: [newColumn('Doing', []), newColumn(name, cards, { type: 'in progress', pullRequestOpened: true })] });
    expect(cardsInReview(opened('Checking'))).toEqual(cards);
    expect([reviewsByName(opened('Checking')), reviewsByName(opened('Review'))]).toEqual([false, true]);
  });

  it('cannot be told while a pull request setting is neither true nor false', () => {
    const merges = (value: unknown) => ({ columns: [newColumn('Released', [], { type: 'finished', pullRequestMerged: value })] });
    expect([isPullRequestUnclear(merges('yes')), isPullRequestUnclear(merges(true))]).toEqual([true, false]);
  });
});

describe('columnProblem', () => {
  it('names a column a card sits in that is not there, or whose cards are no longer worked on', () => {
    const ship = (working: string) => columnProblem({ columns: ['Ship', 'Doing', 'Done', 'Cancelled'].map((name) => newColumn(name, [], name === 'Ship' ? { type: 'in progress', instruction: '/build', working } : undefined)) }, 0);
    expect(ship('doing')).toBeNull();
    expect(ship('Building')).toContain('columns.Ship.working names "Building", which is not a column of this board');
    expect(ship('Done')).toContain('columns.Ship.working names "Done", which is finished');
    expect(ship('cancelled')).toContain('names "Cancelled", which is cancelled');
  });

  it('names a column a pass or a fail goes to that the board does not have', () => {
    const qa = (pass: string) => ({ columns: [newColumn('QA', [], { type: 'in progress', instruction: '/qa', pass }), newColumn('Review', [])] });
    expect(columnProblem(qa('review'), 0)).toBeNull();
    expect(columnProblem(qa('Reveiw'), 0)).toBe('.dashboard/board/column-settings.json: columns.QA.pass names "Reveiw", which is not a column of this board');
  });

  it('names the other column that has the same pull request setting', () => {
    const [qa, checking, done] = ['QA', 'Checking', 'Done'].map((name) => newColumn(name, [], { type: 'in progress', [name === 'Done' ? 'pullRequestMerged' : 'pullRequestOpened']: true }));
    expect(columnProblem({ columns: [qa, checking, done] }, 0)).toContain('columns.QA.pullRequestOpened is on "Checking" too');
    expect(columnProblem({ columns: [qa, checking, done] }, 2)).toBeNull();
  });

  it('finds nothing wrong with a column the board does not have, whatever is wrong with its last one', () => {
    expect(columnProblem({ columns: [newColumn('Shipped', [], { type: 'finishd' })] }, -1)).toBeNull();
  });
});

describe('an unlisted column', () => {
  it('is never the Ship, Review or Backlog the app looks for', () => {
    const board = { columns: [newColumn('Todo', []), ...[SHIP_COLUMN, REVIEW_COLUMN, BACKLOG_COLUMN].map((name) => unlistedColumn(name, []))] };
    expect([shipColumnIndex(board), reviewColumnIndex(board), backlogColumnIndex(board)]).toEqual([-1, -1, 0]);
  });
});

describe('backlogColumnIndex', () => {
  it('is Backlog, else the first not started column, else the first', () => {
    const building = newColumn('Building', []);
    const ideas = newColumn('Ideas', [], { type: 'not started' });
    expect(backlogColumnIndex({ columns: [building, ideas, newColumn(BACKLOG_COLUMN, [])] })).toBe(2);
    expect(backlogColumnIndex({ columns: [building, ideas] })).toBe(1);
    expect(backlogColumnIndex({ columns: [building] })).toBe(0);
  });
});

describe('moveCardById', () => {
  const board = {
    columns: [
      newColumn('Todo', [{ id: 'a', title: 'a', notes: '', priority: 'medium' as const, parent: null }]),
      newColumn(REVIEW_COLUMN, []),
    ],
  };

  it('moves the card the id names', () => {
    expect(moveCardById(board, 'a', 1)?.columns.map((column) => column.cards.map((card) => card.id)))
      .toEqual([[], ['a']]);
  });

  // Null rather than the board unchanged, because every caller writes the answer to disk: an identical
  // rewrite is a file whose mtime moved for nothing, which is a board redrawn under somebody's cursor.
  it('is null when there is nothing to do', () => {
    expect(moveCardById(board, 'a', 0)).toBeNull();
    expect(moveCardById(board, 'nobody', 1)).toBeNull();
    expect(moveCardById(board, 'a', -1)).toBeNull();
    expect(moveCardById(board, 'a', 9)).toBeNull();
  });
});

describe('moveCardToColumn', () => {
  const board = {
    columns: [
      newColumn('Todo', [{ id: 'a', title: 'a', notes: '', priority: 'medium' as const, parent: null }]),
      newColumn(SHIP_COLUMN, []),
      newColumn('Doing', []),
    ],
  };

  it('moves a card straight to a column two along, and lands it last', () => {
    const moved = moveCardToColumn(board, { column: 0, card: 0 }, 2);
    expect(moved.board.columns[0].cards).toEqual([]);
    expect(moved.board.columns[2].cards.map((card) => card.id)).toEqual(['a']);
    expect(moved.selection).toEqual({ column: 2, card: 0 });
  });

  it('ages the card, because a column change is a change to the work', () => {
    const moved = moveCardToColumn(board, { column: 0, card: 0 }, 1);
    expect(moved.board.columns[1].cards[0].updatedAt).toEqual(expect.any(String));
  });

  it('hands back the same board when there is nothing to do', () => {
    expect(moveCardToColumn(board, { column: 0, card: 0 }, 0).board).toBe(board);
    expect(moveCardToColumn(board, { column: 0, card: 0 }, 9).board).toBe(board);
    expect(moveCardToColumn(board, { column: 1, card: 0 }, 2).board).toBe(board);
  });
});

// A ship that worked, on main's board.
describe('returnFromShip', () => {
  const card = (id: string) => ({ id, title: id, notes: '', priority: 'medium' as const, parent: null });
  const before: Board = {
    columns: [
      newColumn('Todo', [card('a'), card('b'), card('c')]),
      newColumn(SHIP_COLUMN, []),
    ],
  };
  const shipped = moveCardToColumn(before, { column: 0, card: 1 }, 1).board;
  const home = shipHome(before, { column: 0, card: 1 });

  it('puts the card back in its row, as it was but for a new date', () => {
    const back = returnFromShip(shipped, home);
    const dated = { ...card('b'), updatedAt: expect.any(String) as string };
    expect(back?.board).toEqual({ columns: [{ ...before.columns[0], cards: [card('a'), dated, card('c')] }, before.columns[1]] });
    expect(back?.selection).toEqual({ column: 0, card: 1 });
  });

  it('keeps an edit made while the ship ran, and still takes the card home', () => {
    const renamed = renameCard(shipped, { column: 1, card: 0 }, 'renamed').board;
    const back = returnFromShip(renamed, home);
    expect(back?.board.columns[0].cards[1].title).toBe('renamed');
    expect(back?.board.columns[1].cards).toEqual([]);
  });

  it('lands last when the column has shrunk under the row it came from', () => {
    const shrunk = deleteCard(deleteCard(shipped, { column: 0, card: 1 }).board, { column: 0, card: 0 }).board;
    const back = returnFromShip(shrunk, home);
    expect(back?.board.columns[0].cards.map((entry) => entry.id)).toEqual(['b']);
  });

  it('leaves a card you already moved home yourself where you put it', () => {
    const moved = moveCardToColumn(shipped, { column: 1, card: 0 }, 0).board;
    expect(returnFromShip(moved, home)).toBeNull();
  });

  it('answers null for a card that is no longer on the board', () => {
    const gone = deleteCard(shipped, { column: 1, card: 0 }).board;
    expect(returnFromShip(gone, home)).toBeNull();
  });

  it('shows an unlisted column again for the card whose leaving took it off the board', () => {
    const older = unlistedColumn('Older', [card('c')]);
    const unlisted: Board = { columns: [newColumn('Todo', []), newColumn(SHIP_COLUMN, []), unlistedColumn('Old', [card('b')]), older] };
    const from = { column: 2, card: 0 };
    const away = withoutEmptyUnlisted(moveCardToColumn(unlisted, from, 1).board);
    expect(away.columns.map((column) => column.name)).toEqual(['Todo', SHIP_COLUMN, 'Older']);
    const back = returnFromShip(away, shipHome(unlisted, from));
    expect(back?.board.columns.slice(2)).toEqual([older, unlistedColumn('Old', [{ ...card('b'), updatedAt: expect.any(String) as string }])]);
    expect(back?.selection).toEqual({ column: 3, card: 0 });
  });

  // Ship one card, then another from the same column while the first is still out, and let them come
  // back in either order. Rows alone put [a, b, c] back as [b, a, c]; the cards below alone as
  // [a, c, b]. Every pair and every finish order has to leave the column in its order.
  const ids = ['a', 'b', 'c', 'd'];
  const column: Board = {
    columns: [
      newColumn('Todo', ids.map(card)),
      newColumn(SHIP_COLUMN, []),
    ],
  };
  type Away = { id: string; home: ShipHome };

  function shipAll(order: string[]): { board: Board; away: Away[] } {
    let board = column;
    const away: Away[] = [];
    for (const id of order) {
      const from = selectionOf(board, id)!;
      const home = shipHome(board, from, away.map((entry) => entry.home));
      board = moveCardToColumn(board, from, 1).board;
      away.push({ id, home });
    }
    return { board, away };
  }

  function permutations(items: string[]): string[][] {
    if (items.length <= 1) return [items];
    return items.flatMap((item, index) =>
      permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]));
  }

  const pairs = ids.flatMap((first) => ids.filter((second) => second !== first).map((second) => [first, second]));
  const triples = permutations(ids).map((order) => order.slice(0, 3));

  it.each([...pairs, ...triples].map((shipped) => ({ label: shipped.join(' then '), shipped })))(
    'puts ships $label from one column back in their rows, whichever finishes first',
    ({ shipped }) => {
      const { board, away } = shipAll(shipped);
      for (const finish of permutations(away.map((entry) => entry.id))) {
        let back = board;
        for (const id of finish) {
          const entry = away.find((candidate) => candidate.id === id)!;
          back = returnFromShip(back, entry.home)!.board;
        }
        expect(titles(back), `finished ${finish.join(', ')}`).toEqual(titles(column));
      }
    },
  );
});

// The condition that decides whether a keystroke starts an agent. It was composed inline in the view,
// where nothing pinned it: drop the direction and a card dragged leftward out of Doing makes a
// worktree and takes a pane on its way past.
describe('dropCard', () => {
  const three = board(['a', 'b', 'c'], []);

  it('lands a card on the row the pointer named in another column', () => {
    const filled = board(['a'], ['x', 'y']);
    expect(titles(dropCard(filled, { column: 0, card: 0 }, 1, 1).board)).toEqual([[], ['x', 'a', 'y']]);
  });

  it('lands a card last in another column when the row is the end of it', () => {
    const filled = board(['a'], ['x', 'y']);
    const dropped = dropCard(filled, { column: 0, card: 0 }, 1, 2);
    expect(titles(dropped.board)).toEqual([[], ['x', 'y', 'a']]);
    expect(dropped.selection).toEqual({ column: 1, card: 2 });
  });

  it('ages a card that crossed a column and leaves one that only changed rows alone', () => {
    const crossed = dropCard(board(['a'], []), { column: 0, card: 0 }, 1, 0);
    expect(crossed.board.columns[1].cards[0].updatedAt).toEqual(expect.any(String));
    const reordered = dropCard(three, { column: 0, card: 0 }, 0, 3);
    expect(reordered.board.columns[0].cards[2].updatedAt).toBeUndefined();
  });

  // The row is read in the column as it looks before the card is lifted out, so a card going down its
  // own column lands one row above the number: taking it out pulls everything below it up.
  it('reorders inside a column, counting the row before the card has left it', () => {
    expect(titles(dropCard(three, { column: 0, card: 0 }, 0, 2).board)).toEqual([['b', 'a', 'c'], []]);
    expect(titles(dropCard(three, { column: 0, card: 0 }, 0, 3).board)).toEqual([['b', 'c', 'a'], []]);
    expect(titles(dropCard(three, { column: 0, card: 2 }, 0, 0).board)).toEqual([['c', 'a', 'b'], []]);
  });

  it('carries the selection to wherever the card landed', () => {
    expect(dropCard(three, { column: 0, card: 0 }, 0, 3).selection).toEqual({ column: 0, card: 2 });
  });

  // Same board back, so the undo step and the file on disk are both left alone.
  it('hands back the same board when the card was let go of where it already was', () => {
    expect(dropCard(three, { column: 0, card: 1 }, 0, 1).board).toBe(three);
    expect(dropCard(three, { column: 0, card: 1 }, 0, 2).board).toBe(three);
  });

  it('hands back the same board for a column that is not there and a column with no card in it', () => {
    expect(dropCard(three, { column: 0, card: 0 }, 9, 0).board).toBe(three);
    expect(dropCard(three, { column: 1, card: 0 }, 0, 0).board).toBe(three);
  });

  // The view measures the rows it draws, so it cannot name one that is not there — but dropCard is
  // reached from outside the view too, and a row past the end has to mean the end.
  it('clamps a row past the end of the column it lands in', () => {
    expect(titles(dropCard(board(['a'], ['x']), { column: 0, card: 0 }, 1, 9).board)).toEqual([[], ['x', 'a']]);
  });
});

describe('isWaitingColumn', () => {
  it('counts Backlog and Todo as waiting, and nothing after', () => {
    const board = formerBoard();
    expect([0, 1, 2, 3].map((index) => isWaitingColumn(board, index))).toEqual([true, true, false, false]);
  });

  it('goes by the type, whatever the column is called and wherever it sits', () => {
    const board = { columns: [newColumn('Todo', [], { type: 'in progress' }), newColumn('Ideas', [], { type: 'not started' })] };
    expect([0, 1].map((index) => isWaitingColumn(board, index))).toEqual([false, true]);
  });
});

describe('isFinishedColumn', () => {
  it('counts Done and Cancelled as finished on a board of the former columns, nothing else', () => {
    const board = formerBoard();
    const finished = board.columns.map((_column, index) => isFinishedColumn(board, index));
    expect(finished).toEqual([false, false, false, false, false, true, true]);
  });

  it('goes by the type, whatever the column is called', () => {
    const board = { columns: [newColumn('Done', [], { type: 'in progress' }), newColumn('Shipped', [], { type: 'finished' })] };
    expect([0, 1].map((index) => isFinishedColumn(board, index))).toEqual([false, true]);
  });
});
