import { describe, expect, it } from 'vitest';
import type { Board } from '../../shared/board/board';
import { cardMoves, moveText } from './card-moves';

function board(columns: Record<string, string[]>): Board {
  return {
    columns: Object.entries(columns).map(([name, ids]) => ({
      name, cards: ids.map((id) => ({ id, title: `Card ${id}` }) as never),
    })),
  };
}

describe('cardMoves', () => {
  it('names each card that changed column', () => {
    const moves = cardMoves(board({ Todo: ['a', 'b'], Doing: [] }), board({ Todo: ['b'], Doing: ['a'] }));
    expect(moves).toEqual([{ card: 'a', title: 'Card a', from: 'Todo', to: 'Doing' }]);
    expect(moves.map(moveText)).toEqual(['"Card a" Todo → Doing']);
  });
  it('says nothing about a reorder, a new card or a deleted one', () => {
    expect(cardMoves(board({ Todo: ['a', 'b'] }), board({ Todo: ['b', 'a', 'c'] }))).toEqual([]);
    expect(cardMoves(board({ Todo: ['a'] }), board({ Todo: [] }))).toEqual([]);
  });
});
