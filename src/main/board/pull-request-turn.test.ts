import { describe, expect, it } from 'vitest';
import { newColumn, type Card } from '../../shared/board/board';
import type { PullRequest } from './pull-request-column';
import { isOthersTurn, LEFT_TO_OTHERS_MS, turnsLeft, type Turn } from './pull-request-turn';

const OPEN: PullRequest = { number: 12, state: 'OPEN', title: 'Fix the login race', url: 'https://github.com/o/r/pull/12' };
const MERGED: PullRequest = { ...OPEN, state: 'MERGED' };

// The card in `from`, its pull request taking it to `to`, asked by an app without its worktree. A column
// named QA starts a run.
function turn(from: string, to: string, over: Partial<Turn> = {}, fields: Partial<Card> = {}): Turn {
  const card: Card = { id: 'card', title: 'Fix login', notes: '', priority: 'medium', parent: null, ...fields };
  const columns = ['Doing', 'QA', 'Checking'].map((name) => newColumn(name, name === from ? [card] : [], { type: 'in progress', ...(name === 'QA' && { instruction: '/qa' }) }));
  return { board: { columns }, cardId: 'card', step: { board: null, column: to }, pull: OPEN, hasWorktree: false, person: 'Sam', leftFor: () => 0, ...over };
}
const waited = { leftFor: () => LEFT_TO_OTHERS_MS };

describe('isOthersTurn', () => {
  it('leaves a move that starts a run to the app with the worktree, and makes it once none has for a while', () => {
    expect(isOthersTurn(turn('Doing', 'QA'))).toBe(true);
    expect(isOthersTurn(turn('Doing', 'QA', { hasWorktree: true }))).toBe(false);
    expect(isOthersTurn(turn('Doing', 'QA', waited))).toBe(false);
  });

  it('makes a move that starts nothing at once', () => {
    expect(isOthersTurn(turn('Doing', 'Checking'))).toBe(false);
  });

  it('never starts a run on a card of somebody else', () => {
    expect(isOthersTurn(turn('Doing', 'QA', waited, { assignee: 'Robin' }))).toBe(true);
    expect(isOthersTurn(turn('Doing', 'QA', waited, { assignee: 'Sam' }))).toBe(false);
  });

  it('never moves a card that may be on a run in the other app, but for a merge', () => {
    expect(isOthersTurn(turn('QA', 'Checking', waited))).toBe(true);
    expect(isOthersTurn(turn('QA', 'Checking', { pull: MERGED }))).toBe(false);
  });

  it('leaves a card that may sit there for a run in the other app a while, and for good when it is somebody else\'s', () => {
    const sits = (over: Partial<Turn> = {}, fields: Partial<Card> = {}) => {
      const made = turn('Doing', 'Checking', over, fields);
      return isOthersTurn({ ...made, board: { columns: made.board.columns.map((column) => (column.name === 'QA' ? { ...column, working: 'Doing' } : column)) } });
    };
    expect(sits()).toBe(true);
    expect(sits(waited)).toBe(false);
    expect(sits(waited, { assignee: 'Robin' })).toBe(true);
    expect([sits({ hasWorktree: true }), sits({ pull: MERGED })]).toEqual([false, false]);
  });

  it('takes an open one out of a finished column with an instruction, once it has waited', () => {
    const released = turn('QA', 'Checking', waited);
    const columns = released.board.columns.map((column) => (column.name === 'QA' ? { ...column, type: 'finished' as const } : column));
    expect(isOthersTurn({ ...released, board: { columns } })).toBe(false);
  });
});

describe('turnsLeft', () => {
  it('counts from the first asking about each state of the pull request', () => {
    let now = 1000;
    const { leftFor, taken } = turnsLeft(() => now);
    expect(leftFor('card', OPEN)).toBe(0);
    now += 50;
    expect([leftFor('card', OPEN), leftFor('card', MERGED)]).toEqual([50, 0]);
    taken('card');
    now += 50;
    expect(leftFor('card', MERGED)).toBe(0);
  });
});
