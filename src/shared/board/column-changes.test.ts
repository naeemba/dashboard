import { describe, expect, it } from 'vitest';
import { newColumn, unlistedColumn, type Board, type Column } from './board';
import { columnRenames, withColumnAdded, withColumnPlaced, withColumnRenamed, withoutColumn } from './column-changes';
import { board as cardsIn } from './test-board';

const cards = (...ids: string[]) => cardsIn(ids).columns[0].cards;
const column = (name: string, ids: string[] = [], settings?: unknown): Column => newColumn(name, cards(...ids), settings);
const boardOf = (...columns: Column[]): Board => ({ columns });
const placed = (board: Board) => board.columns.map(({ name, cards: held }) => [name, ...held.map((card) => card.id)].join(' '));

const board = boardOf(
  column('Todo', ['a']),
  column('Doing', [], { type: 'in progress', pass: 'qa', fail: 'Todo' }),
  column('QA', ['b'], { type: 'in progress', instruction: '/qa' }),
);

describe('withColumnAdded', () => {
  it('puts the new column right of the one named, or first', () => {
    expect(placed(withColumnAdded(board, 'Ideas', 'todo'))).toEqual(['Todo a', 'Ideas', 'Doing', 'QA b']);
    expect(placed(withColumnAdded(board, 'Ideas', ''))).toEqual(['Ideas', 'Todo a', 'Doing', 'QA b']);
  });

  it('takes in the cards that wait in an unlisted column of its name', () => {
    const next = withColumnAdded(boardOf(column('Todo'), unlistedColumn('ideas', cards('c'))), 'Ideas', 'Todo');
    expect(placed(next)).toEqual(['Todo', 'Ideas c']);
    expect(next.columns[1].unlisted).toBeUndefined();
  });
});

describe('withColumnRenamed', () => {
  it('takes along the cards, the column\'s settings and every setting that names it', () => {
    const next = withColumnRenamed(board, 'QA', 'Test');
    expect(placed(next)).toEqual(['Todo a', 'Doing', 'Test b']);
    expect(next.columns.slice(1).map(({ settings }) => settings)).toEqual([
      { type: 'in progress', pass: 'Test', fail: 'Todo' }, { type: 'in progress', instruction: '/qa' },
    ]);
  });

  it('keeps the type that only the old name said', () => {
    expect(withColumnRenamed(boardOf(column('Done')), 'Done', 'Shipped').columns[0].type).toBe('finished');
  });

  it('takes in the cards that wait in an unlisted column of the new name', () => {
    expect(placed(withColumnRenamed(boardOf(column('QA', ['b']), unlistedColumn('Test', cards('c'))), 'QA', 'Test'))).toEqual(['Test b c']);
  });
});

describe('withoutColumn', () => {
  it('takes the column off and clears the settings that name it, no other', () => {
    const next = withoutColumn(board, 'QA');
    expect(placed(next)).toEqual(['Todo a', 'Doing']);
    expect(next.columns[1].settings).toEqual({ type: 'in progress', fail: 'Todo' });
  });
});

describe('withColumnPlaced', () => {
  it('moves the column right of the one named, or first', () => {
    expect(placed(withColumnPlaced(board, 'QA', 'Todo'))).toEqual(['Todo a', 'QA b', 'Doing']);
    expect(placed(withColumnPlaced(board, 'QA', ''))).toEqual(['QA b', 'Todo a', 'Doing']);
  });

  it('is the same board for a column that stands there already, or a place that has gone', () => {
    expect(withColumnPlaced(board, 'QA', 'Doing')).toBe(board);
    expect(withColumnPlaced(board, 'QA', 'Ideas')).toBe(board);
  });
});

describe('columnRenames', () => {
  const before = boardOf(column('Todo', ['a']), column('QA', ['b', 'c', 'd']));

  it('tells a renamed column by its cards, though one of them moved on', () => {
    expect(columnRenames(before, boardOf(column('Todo', ['a', 'b']), column('Ideas'), column('Test', ['c', 'd'])))).toEqual([{ from: 'QA', to: 'Test' }]);
  });

  it('does not count the cards that moved on to a column that was there already', () => {
    const half = boardOf(column('Todo', ['a']), column('QA', ['b', 'c']), column('Done'));
    expect(columnRenames(half, boardOf(column('Todo', ['a']), column('Test', ['c']), column('Done', ['b'])))).toEqual([{ from: 'QA', to: 'Test' }]);
  });

  it('tells no rename from the one card of a column that moved on', () => {
    const single = boardOf(column('Todo'), column('QA', ['b']), column('Done'));
    expect(columnRenames(single, boardOf(column('Todo'), column('Test'), column('Done', ['b'])))).toEqual([]);
  });

  it('tells no rename when the cards are split evenly between two new columns', () => {
    const split = boardOf(column('QA', ['b', 'c']));
    expect(columnRenames(split, boardOf(column('Test', ['b']), column('Ideas', ['c'])))).toEqual([]);
  });

  it('tells a renamed column without cards when one went and one came', () => {
    const empty = boardOf(column('Todo'), column('QA'));
    expect(columnRenames(empty, boardOf(column('Todo'), column('Test')))).toEqual([{ from: 'QA', to: 'Test' }]);
    expect(columnRenames(empty, boardOf(column('Todo'), column('Test'), column('Ideas')))).toEqual([]);
  });

  it('takes a column whose cards went to one that was there already for deleted, not renamed', () => {
    expect(columnRenames(before, boardOf(column('Todo', ['a', 'b', 'c', 'd']), column('Ideas')))).toEqual([]);
  });
});
