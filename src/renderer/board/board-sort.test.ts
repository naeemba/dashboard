import { describe, expect, it } from 'vitest';
import { type Board, type Card, newColumn } from '../../shared/board/board';
import { sortedReorderRefusal, sortedRows, sortFromStored } from './board-sort';

const day = (date: number): string => `2026-12-${String(date).padStart(2, '0')}T10:00:00Z`;
function card(id: string, fields: Partial<Card> = {}): Card {
  return { id, title: id, notes: '', priority: 'medium', parent: null, ...fields };
}
const todo = [
  card('a', { priority: 'low', createdAt: day(1), updatedAt: day(9) }),
  card('b', { priority: 'urgent', createdAt: day(3), updatedAt: day(2) }),
  card('c', { priority: 'low' }),
  card('d', { priority: 'urgent', createdAt: day(2), updatedAt: day(5) }),
];
const board: Board = { columns: [
  newColumn('Todo', todo),
  newColumn('Done', [card('old', { updatedAt: day(1) }), card('new', { updatedAt: day(8) }), card('made', { createdAt: day(4) })]),
] };
const ids = (column: number, rows: number[]) => rows.map((row) => board.columns[column].cards[row].id);
const all = [0, 1, 2, 3];

describe('sortedRows', () => {
  it('keeps the own order as it is', () => {
    expect(ids(0, sortedRows(board, 0, all, 'own'))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('puts urgent first, cards that tie in their own order', () => {
    expect(ids(0, sortedRows(board, 0, all, 'priority'))).toEqual(['b', 'd', 'a', 'c']);
  });

  it('puts the last changed or the newest made first, a card with no date last', () => {
    expect(ids(0, sortedRows(board, 0, all, 'updated'))).toEqual(['a', 'd', 'b', 'c']);
    expect(ids(0, sortedRows(board, 0, all, 'created'))).toEqual(['b', 'd', 'a', 'c']);
  });

  it('draws Done newest first whatever the sort, by when it finished or else was made', () => {
    for (const sort of ['own', 'priority', 'created'] as const) {
      expect(ids(1, sortedRows(board, 1, [0, 1, 2], sort))).toEqual(['new', 'made', 'old']);
    }
  });

  it('sorts only the rows it is given', () => {
    expect(ids(0, sortedRows(board, 0, [0, 3], 'priority'))).toEqual(['d', 'a']);
  });
});

describe('sortedReorderRefusal', () => {
  it('lets a reorder through in own order', () => {
    expect(sortedReorderRefusal(board, 0, 'own')).toBeNull();
  });

  it("refuses a reorder where the order drawn is not the file's", () => {
    expect(sortedReorderRefusal(board, 0, 'updated')).toMatch(/Sorted by last changed/);
    expect(sortedReorderRefusal(board, 1, 'own')).toMatch(/Done shows the newest first/);
  });
});

describe('sortFromStored', () => {
  it('reads a known sort, and anything else as own order', () => {
    expect(sortFromStored('created')).toBe('created');
    expect(sortFromStored(null)).toBe('own');
    expect(sortFromStored('sideways')).toBe('own');
  });
});
