import { describe, expect, it } from 'vitest';
import { type Board, newColumn } from '../../shared/board/board';
import { cardMoves, moveText } from './card-moves';

function board(columns: Record<string, string[]>): Board {
  return {
    columns: Object.entries(columns).map(([name, ids]) => (newColumn(name, ids.map((id) => ({ id, title: `Card ${id}` }) as never)))),
  };
}

describe('cardMoves', () => {
  it('names each card that changed column', () => {
    const moves = cardMoves(board({ Todo: ['a', 'b'], Doing: [] }), board({ Todo: ['b'], Doing: ['a'] }));
    expect(moves).toEqual([{ card: 'a', title: 'Card a', from: 'Todo', to: 'Doing', toType: 'in progress' }]);
    expect(moves.map(moveText)).toEqual(['"Card a" Todo → Doing']);
  });
  it('says nothing about a reorder, a new card or a deleted one', () => {
    expect(cardMoves(board({ Todo: ['a', 'b'] }), board({ Todo: ['b', 'a', 'c'] }))).toEqual([]);
    expect(cardMoves(board({ Todo: ['a'] }), board({ Todo: [] }))).toEqual([]);
  });
  it('takes no card of a renamed column for moved, but one that left it', () => {
    expect(cardMoves(board({ Todo: ['a', 'b', 'c'], Doing: [] }), board({ Next: ['a', 'b'], Doing: ['c'] }))).toMatchObject([{ card: 'c', from: 'Next', to: 'Doing' }]);
  });
});
