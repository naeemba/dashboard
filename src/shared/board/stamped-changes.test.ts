import { describe, expect, it } from 'vitest';
import { deleteCard, moveCardToColumn, renameCard, type Board } from './board';
import { withColumnRenamed } from './column-changes';
import { board } from './test-board';
import { stampedChanges } from './stamped-changes';

const first = { column: 0, card: 0 };
const LATER = '2999-01-01T00:00:00.000Z';
const dates = (of: Board) => Object.fromEntries(of.columns.flatMap((column) => column.cards.map((card) => [card.id, card.updatedAt])));

describe('stampedChanges', () => {
  const start = board(['a', 'b'], []);

  it('dates a card an undo moved back, and no other', () => {
    const moved = moveCardToColumn(start, first, 1).board;
    const stamped = stampedChanges(moved, start, LATER);
    expect(dates(stamped)).toEqual({ a: LATER, b: undefined });
    expect(stamped.columns.map((column) => column.cards.map((card) => card.id))).toEqual([['a', 'b'], []]);
  });

  it('dates a card an undo gave its old title', () => {
    expect(dates(stampedChanges(renameCard(start, first, 'renamed').board, start, LATER))).toEqual({ a: LATER, b: undefined });
  });

  it('dates a deleted card an undo brought back', () => {
    expect(dates(stampedChanges(deleteCard(start, first).board, start, LATER))).toEqual({ a: LATER, b: undefined });
  });

  it('dates no card when an undo gives a column its old name back', () => {
    expect(dates(stampedChanges(withColumnRenamed(start, 'Column 0', 'Next'), start, LATER))).toEqual({ a: undefined, b: undefined });
  });

  it('dates nothing for a dated change, a reorder or nothing', () => {
    for (const saved of [moveCardToColumn(start, first, 1).board, board(['b', 'a'], []), start]) {
      expect(stampedChanges(start, saved, LATER)).toEqual(saved);
    }
  });
});
