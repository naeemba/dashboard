import { describe, expect, it } from 'vitest';
import { addCard, CANCELLED_COLUMN, columnNamed, DONE_COLUMN, emptyBoard, newColumn } from '../../shared/board/board';
import { deleteKeyOutcome, deleteQuestion } from './card-delete';

const empty = emptyBoard();
const cancelled = columnNamed(empty, CANCELLED_COLUMN);

describe('deleteQuestion', () => {
  it('counts every card that would go with this one', () => {
    const card = (id: string, parent: string | null) => ({ id, title: id, notes: '', priority: 'medium' as const, parent });
    const cards = [card('a', null), card('b', 'a'), card('c', 'b')];
    const board = { columns: [newColumn('Todo', cards)] };
    expect(cards.map((each) => deleteQuestion(board, each))).toEqual(['Delete "a" and its 2 subtasks?', 'Delete "b" and its 1 subtask?', 'Delete "c"?']);
  });
});

describe('deleteKeyOutcome', () => {
  it('moves a card outside Cancelled there', () => {
    const { board, selection } = addCard(empty, { column: 1, card: 0 }, 'a', 'Card');
    expect(deleteKeyOutcome(board, selection)).toEqual({ kind: 'cancel', column: cancelled });
  });

  it('deletes a card already in Cancelled', () => {
    const { board, selection } = addCard(empty, { column: cancelled, card: 0 }, 'a', 'Card');
    expect(deleteKeyOutcome(board, selection)).toEqual({ kind: 'delete' });
  });

  // Done's lock (board-decision-3): a stray `d` on a merged card must not move it, and the confirm
  // in front of a delete keeps it from doing anything unasked.
  it('deletes a card in Done after the confirm rather than cancelling it', () => {
    const { board, selection } = addCard(empty, { column: columnNamed(empty, DONE_COLUMN), card: 0 }, 'a', 'Card');
    expect(deleteKeyOutcome(board, selection)).toEqual({ kind: 'delete' });
  });

  it('deletes on a board with no cancelled column', () => {
    const { board, selection } = addCard({ columns: [newColumn('Todo', [])] }, { column: 0, card: 0 }, 'a', 'Card');
    expect(deleteKeyOutcome(board, selection)).toEqual({ kind: 'delete' });
  });

  it('goes by the type of the columns, whatever their names', () => {
    const columns = [newColumn('Ideas', []), newColumn('Shipped', [], { type: 'finished' }), newColumn('Dropped', [], { type: 'cancelled' })];
    const outcomes = columns.map((_column, index) => {
      const { board, selection } = addCard({ columns }, { column: index, card: 0 }, 'a', 'Card');
      return deleteKeyOutcome(board, selection);
    });
    expect(outcomes).toEqual([{ kind: 'cancel', column: 2 }, { kind: 'delete' }, { kind: 'delete' }]);
  });

  it('does nothing with no card selected', () => {
    expect(deleteKeyOutcome(empty, { column: 0, card: 0 })).toBeNull();
  });
});
