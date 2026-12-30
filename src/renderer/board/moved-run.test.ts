import { describe, expect, it } from 'vitest';
import { cardById, columnNamed, moveCardById, newColumn, selectionOf, type Board, type Card } from '../../shared/board/board';
import type { RunProgress } from '../../shared/board/column-run';
import { withColumnRenamed } from '../../shared/board/column-changes';
import { moveNow, movedSaid, runAnswers, runQuestion, runToAskAbout, whyNotStopped } from './moved-run';

const card = (id: string): Card => ({ id, title: id, notes: '', priority: 'medium', parent: null });
const board: Board = { columns: [newColumn('Doing', [card('other')]), newColumn('QA', [card('login'), card('logout')]), newColumn('Review', [])] };
const working: RunProgress = { column: 'QA', stage: 'working', reason: '' };
const moved = { id: 'login', title: 'login', from: 'QA', to: 'Doing' };

describe('the question before a move', () => {
  it('is about the run at work on the card that moves, and about no other', () => {
    const after = moveCardById(board, 'login', 0)!;
    expect(runToAskAbout(board, after, { logout: working, login: working })).toEqual({ card: moved, run: working });
    expect(runToAskAbout(board, after, { logout: working })).toBeUndefined();
    for (const stage of ['queued', 'held', 'starting'] as const) expect(runToAskAbout(board, after, { login: { ...working, stage } })).toBeUndefined();
  });

  it('is not asked of a card that stays in its column, is new, or is deleted', () => {
    const [doing, qa, review] = board.columns;
    const underWay = { login: working, new: working };
    expect(runToAskAbout(board, { columns: [doing, { ...qa, cards: [card('logout'), card('login'), card('new')] }, review] }, underWay)).toBeUndefined();
    expect(runToAskAbout(board, { columns: [doing, { ...qa, cards: [] }, review] }, underWay)).toBeUndefined();
  });

  it('is not asked when a column gets its old name back', () => {
    const renamed = withColumnRenamed(board, 'QA', 'Testing');
    expect(runToAskAbout(renamed, board, { login: { ...working, column: 'Testing' } })).toBeUndefined();
  });

  it('names the card, which an undo can move without the highlight on it', () => {
    expect(runQuestion('QA', 'Fix login')).toBe('QA is at work on "Fix login": stop it, or let it finish?');
  });

  it('offers to let the run finish first', () => {
    expect(runAnswers('').map(({ choice }) => choice)).toEqual(['finish', 'stop']);
    expect(runAnswers('stop').map(({ choice }) => choice)).toEqual(['stop']);
  });
});

describe('the move once the question is answered', () => {
  it('is made on the board as it is by then', () => {
    const meanwhile = moveCardById(board, 'logout', columnNamed(board, 'Doing'))!;
    const now = moveNow(meanwhile, moved, 1)!;
    expect(now.from).toEqual(selectionOf(meanwhile, 'login'));
    expect(now.change.selection).toEqual({ column: 0, card: 1 });
    expect(now.change.board.columns[0].cards).toHaveLength(3);
    expect(cardById(now.change.board, 'logout')).toBeDefined();
  });

  it('is not made for a card its run moved on, or into a column that is gone', () => {
    expect(moveNow(moveCardById(board, 'login', columnNamed(board, 'Review'))!, moved, 0)).toBeNull();
    expect(moveNow({ columns: board.columns.slice(1) }, moved, 0)).toBeNull();
  });
});

describe('what is said when the run is to stop', () => {
  it('is why it did not, refused or failed, and nothing once it stopped', async () => {
    await expect(whyNotStopped(async () => ({ output: 'stopped the run of QA on "login"' }))).resolves.toEqual({ why: '', isFailure: false });
    await expect(whyNotStopped(async () => ({ refused: 'QA goes on: its pane is busy' }))).resolves.toEqual({ why: 'QA goes on: its pane is busy', isFailure: false });
    await expect(whyNotStopped(async () => { throw new Error('no answer'); })).resolves.toEqual({ why: 'Run not stopped: no answer', isFailure: true });
  });

  it('stays in front of what the move started', () => {
    const why = 'QA goes on: its pane is busy';
    expect(movedSaid(why, 'queued q8, 1st')).toMatch(/^QA goes on: its pane is busy.*queued q8, 1st$/);
    expect(movedSaid(why, '')).toBe(why);
    expect(movedSaid('', 'queued q8, 1st')).toBe('queued q8, 1st');
  });
});
