import { describe, expect, it } from 'vitest';
import { cardById, columnNamed, type Board } from '../../../shared/board/board';
import { formerBoard } from '../../../shared/board/test-board';
import { cardStart, startedBoard } from './start';

function boardOnBranch(column: string, branch?: string): Board {
  const board = formerBoard();
  board.columns[columnNamed(board, column)].cards.push({ id: 'card', title: 'Fix login', notes: '', priority: 'medium', parent: null, ...(branch && { branch }) });
  return board;
}

function columnOf(board: Board | null): string | undefined {
  return board?.columns.find((column) => column.cards.some((card) => card.id === 'card'))?.name;
}

describe('startedBoard', () => {
  it.each(['Backlog', 'Ship', 'Doing', 'Done'])('leaves a card in %s, writing its branch', (column) => {
    const started = startedBoard(boardOnBranch(column), 'card', 'fix-login');
    expect(columnOf(started)).toBe(column);
    expect(cardById(started!, 'card')?.branch).toBe('fix-login');
  });

  it('changes nothing for a card that has a branch, or is not on the board', () => {
    expect(startedBoard(boardOnBranch('Ship', 'by-hand'), 'card', 'fix-login')).toBeNull();
    expect(startedBoard(boardOnBranch('Todo'), 'gone', 'fix-login')).toBeNull();
  });

  it('writes the worker over whoever was on the card, clearing a person it does not know', () => {
    const started = startedBoard(boardOnBranch('Ship'), 'card', 'fix-login', { person: 'Benyamin', agent: 'terminal 3' });
    expect(cardById(started!, 'card')).toMatchObject({ assignee: 'Benyamin', agent: 'terminal 3' });
    const again = startedBoard(started!, 'card', 'fix-login', { person: undefined, agent: 'terminal 4' });
    expect(cardById(again!, 'card')?.assignee).toBeUndefined();
    expect(cardById(again!, 'card')?.agent).toBe('terminal 4');
    expect(startedBoard(again!, 'card', 'fix-login', { person: undefined, agent: 'terminal 4' })).toBeNull();
  });
});

describe('card.start', () => {
  it('writes the started board once, and refuses a start with no branch', async () => {
    const writes: Board[] = [];
    let board = boardOnBranch('Ship');
    const ports = {
      read: () => ({ board, brokenFiles: [] }), board: () => board,
      write: (_projectPath: string, next: Board) => { board = next; writes.push(next); }, person: async () => 'naeemba',
    };
    const input = { projectPath: '/work/api', id: 'card', branch: 'fix-login', agent: null };
    await expect(cardStart.run(ports, input)).resolves.toEqual({ output: 'card card is in Ship on fix-login' });
    await expect(cardStart.run(ports, input)).resolves.toEqual({ output: 'card card is already under way' });
    expect(writes).toHaveLength(1);
    board = boardOnBranch('Done');
    await expect(cardStart.run(ports, input)).resolves.toEqual({ output: 'card card is in Done on fix-login' });
    expect(cardStart.input({ projectPath: '/work/api', id: 'card', branch: ' ' })).toEqual({ refused: 'a started card needs its branch' });
    expect(cardById(board, 'card')?.assignee).toBeUndefined();
  });

  it('names this Dashboard\'s person and the pane on a ship', async () => {
    let board = boardOnBranch('Ship');
    const ports = { read: () => ({ board, brokenFiles: [] }), board: () => board, write: (_projectPath: string, next: Board) => { board = next; }, person: async () => 'naeemba' };
    await cardStart.run(ports, { projectPath: '/work/api', id: 'card', branch: 'fix-login', agent: 'terminal 2' });
    expect(cardById(board, 'card')).toMatchObject({ assignee: 'naeemba', agent: 'terminal 2' });
    expect(cardStart.input({ projectPath: '/work/api', id: 'card', branch: 'b' })).toMatchObject({ agent: null });
  });
});
