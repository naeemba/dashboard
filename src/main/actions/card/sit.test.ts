import { describe, expect, it } from 'vitest';
import { newColumn, selectionOf, type Board, type Card } from '../../../shared/board/board';
import { cardSit } from './sit';

const card: Card = { id: 'card', title: 'Fix login', notes: '', priority: 'medium', parent: null };

function sitting(brokenFiles: string[] = []) {
  let board: Board = { columns: [newColumn('Ship', [card]), newColumn('Doing', [], { type: 'in progress', instruction: '/build' })] };
  const ports = { read: () => ({ board, brokenFiles }), board: () => board, write: (_projectPath: string, next: Board) => { board = next; } };
  return {
    column: () => board.columns[selectionOf(board, 'card')!.column].name,
    sit: (from: string, to: string, id = 'card') => cardSit.run(ports, { projectPath: '/work/api', id, from, to }),
  };
}

describe('card.sit', () => {
  it('has written the move when it is called, for the caller that reads the board next', () => {
    const { sit, column } = sitting();
    void sit('ship', 'doing');
    expect(column()).toBe('Doing');
  });

  it('leaves a card that is somewhere else, a board without the column, and one that does not parse', async () => {
    const { sit, column } = sitting();
    await expect(sit('Doing', 'Ship')).resolves.toMatchObject({ refused: 'card card is not in Doing any more', needless: true });
    await expect(sit('Ship', 'Building')).resolves.toEqual({ refused: 'Building is not a column of the board' });
    expect(column()).toBe('Ship');
    await expect(sitting(['cards/x.json']).sit('Ship', 'Doing')).resolves.toHaveProperty('refused');
  });

  it('says that a card is somewhere else though a file is broken, and not of one it cannot find', async () => {
    const { sit } = sitting(['cards/x.json']);
    await expect(sit('Doing', 'Ship')).resolves.toMatchObject({ refused: 'card card is not in Doing any more', needless: true });
    const lost = await sit('Doing', 'Ship', 'lost');
    expect(lost).toHaveProperty('refused');
    expect(lost).not.toHaveProperty('needless');
  });

  it('takes two column names', () => {
    expect(cardSit.input({ projectPath: '/work/api', id: 'card', from: 'Ship' })).toHaveProperty('refused');
    expect(cardSit.input({ projectPath: '/work/api', id: ' ', from: 'Ship', to: 'Doing' })).toHaveProperty('refused');
    expect(cardSit.input({ projectPath: '/work/api', id: 'card', from: 'Ship', to: 'Doing' })).toMatchObject({ from: 'Ship', to: 'Doing' });
  });
});
