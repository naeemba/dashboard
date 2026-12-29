import { describe, expect, it } from 'vitest';
import { cardById, columnNamed, emptyBoard, newColumn, unlistedColumn, type Board, type Card } from '../../shared/board/board';
import {
  DONE_FOLLOWED_MS, followedBranch, followStep, latestPullRequest, pullRequestComment, type PullRequest,
} from './pull-request-column';

const NOW = Date.parse('2026-11-09T12:00:00Z');

function boardWith(column: string, fields: Partial<Card> = {}): Board {
  const board = emptyBoard();
  const card: Card = { id: 'card', title: 'Fix login', notes: '', priority: 'medium', parent: null, ...fields };
  board.columns[columnNamed(board, column)].cards.push(card);
  return board;
}

function pull(state: PullRequest['state'], number = 12): PullRequest {
  return { number, state, title: 'Fix the login race', url: `https://github.com/o/r/pull/${number}` };
}

function said(state: PullRequest['state'], number = 12) {
  return { body: pullRequestComment(pull(state, number), state === 'CLOSED') };
}

function card(board: Board | null): Card | undefined {
  return board === null ? undefined : cardById(board, 'card');
}

describe('latestPullRequest', () => {
  it('takes an open pull request over a newer closed one, else the newest', () => {
    const closed = pull('CLOSED', 13);
    expect(latestPullRequest(JSON.stringify([closed, pull('OPEN')]))).toEqual(pull('OPEN'));
    expect(latestPullRequest(JSON.stringify([closed, pull('MERGED')]))).toEqual(closed);
    expect(latestPullRequest('[]')).toBeNull();
    expect(latestPullRequest(JSON.stringify([{ number: 'x' }]))).toBeNull();
    expect(() => latestPullRequest('gh: not logged in')).toThrow();
  });
});

describe('followedBranch', () => {
  const followed = (column: string, fields: Partial<Card> = {}, branch: string | undefined = 'fix-login') =>
    followedBranch(card(boardWith(column, { branch, ...fields }))!, newColumn(column, []), undefined, NOW) !== undefined;
  const branchless = followedBranch(card(boardWith('Doing'))!, newColumn('Doing', []), undefined, NOW);

  it('asks about a card with a branch, never one without or one cancelled', () => {
    expect(followed('Doing')).toBe(true);
    expect(branchless).toBeUndefined();
    expect(followedBranch(card(boardWith('Doing'))!, newColumn('Doing', []), 'from-the-record', NOW)).toBe('from-the-record');
    expect(followedBranch(card(boardWith('Doing', { branch: 'own' }))!, newColumn('Doing', []), 'from-the-record', NOW)).toBe('own');
    expect(followed('Cancelled')).toBe(false);
  });

  it('does not ask about a card whose column has a mistake in its settings: it may be a cancelled one', () => {
    expect(followedBranch(card(boardWith('Doing', { branch: 'own' }))!, newColumn('Dropped', [], { type: 'canceled' }), undefined, NOW)).toBeUndefined();
  });

  it('goes by the column\'s type, whatever its name', () => {
    const undated = card(boardWith('Doing', { branch: 'own' }))!;
    for (const type of ['finished', 'cancelled']) {
      expect(followedBranch(undated, newColumn('Doing', [], { type }), undefined, NOW)).toBeUndefined();
    }
  });

  it('stops once the merge is on the card', () => {
    expect(followed('Review', { pullRequest: 12, comments: [said('MERGED')] })).toBe(false);
    expect(followed('Review', { pullRequest: 12, comments: [said('OPEN')] })).toBe(true);
  });

  it('asks about a Done card only for a day after it last changed', () => {
    const at = (ago: number) => new Date(NOW - ago).toISOString();
    expect(followed('Done', { updatedAt: at(DONE_FOLLOWED_MS - 1000) })).toBe(true);
    expect(followed('Done', { updatedAt: at(DONE_FOLLOWED_MS + 1000) })).toBe(false);
    expect(followed('Done')).toBe(false);
  });

  it('asks about a card in an unlisted column only for a day after it last changed', () => {
    const asked = (ago: number) => followedBranch(
      card(boardWith('Doing', { branch: 'own', updatedAt: new Date(NOW - ago).toISOString() }))!, unlistedColumn('Shipped', []), undefined, NOW);
    expect(asked(DONE_FOLLOWED_MS - 1000)).toBe('own');
    expect(asked(DONE_FOLLOWED_MS + 1000)).toBeUndefined();
  });
});

describe('followStep', () => {
  it('moves a card into Review when its pull request opens, recording it and saying so once', () => {
    const step = followStep(boardWith('Doing'), 'card', 'fix-login', pull('OPEN'));
    expect(step.column).toBe('Review');
    expect(card(step.board)).toMatchObject({ pullRequest: 12, branch: 'fix-login' });
    expect(card(step.board)?.comments?.map((each) => each.body)).toEqual([
      'Pull request #12 opened: Fix the login race https://github.com/o/r/pull/12',
    ]);
    const again = followStep(step.board!, 'card', 'fix-login', pull('OPEN'));
    expect(again).toEqual({ board: null, column: null });
  });

  it('leaves a card moved on from Review once it was said, except out of Done', () => {
    const fields = { pullRequest: 12, branch: 'fix-login', comments: [said('OPEN')] };
    expect(followStep(boardWith('Doing', fields), 'card', 'fix-login', pull('OPEN'))).toEqual({ board: null, column: null });
    expect(followStep(boardWith('Done', fields), 'card', 'fix-login', pull('OPEN')).column).toBe('Review');
  });

  it('moves a merged card into Done once, with the line', () => {
    const fields = { pullRequest: 12, branch: 'fix-login', comments: [said('OPEN')] };
    const step = followStep(boardWith('Review', fields), 'card', 'fix-login', pull('MERGED'));
    expect(step.column).toBe('Done');
    expect(card(step.board)?.comments?.at(-1)?.body).toMatch(/^Pull request #12 merged: /);
    const merged = { ...fields, comments: [said('OPEN'), said('MERGED')] };
    expect(followStep(boardWith('Doing', merged), 'card', 'fix-login', pull('MERGED'))).toEqual({ board: null, column: null });
    expect(followStep(boardWith('Done', fields), 'card', 'fix-login', pull('MERGED')).column).toBeNull();
  });

  it('takes a finished column of another name as Done: a merge leaves the card there, an open or closed one takes it out', () => {
    const fields = { id: 'card', title: 'Fix login', notes: '', priority: 'medium' as const, parent: null, branch: 'fix-login' };
    const board = { columns: [newColumn('Doing', []), newColumn('Review', []), newColumn('Shipped', [fields], { type: 'finished' })] };
    const into = (state: PullRequest['state']) => followStep(board, 'card', 'fix-login', pull(state)).column;
    expect([into('MERGED'), into('OPEN'), into('CLOSED')]).toEqual([null, 'Review', 'Doing']);
  });

  it('leaves the card where it is on a board without Review, Doing and Done, and still says what happened', () => {
    const fields = { id: 'card', title: 'Fix login', notes: '', priority: 'medium' as const, parent: null, branch: 'fix-login' };
    const board = (at: number) => ({ columns: [newColumn('Building', []), newColumn('Shipped', [], { type: 'finished' })]
      .map((column, index) => (index === at ? { ...column, cards: [fields] } : column)) });
    for (const [at, state] of [[0, 'OPEN'], [0, 'MERGED'], [1, 'OPEN'], [1, 'CLOSED']] as const) {
      const step = followStep(board(at), 'card', 'fix-login', pull(state));
      expect(step.column).toBeNull();
      expect(card(step.board)?.comments?.map((each) => each.body)).toEqual([pullRequestComment(pull(state), false)]);
    }
  });

  it('sends a card back to Doing from Review or Done when its pull request closes unmerged, once', () => {
    const fields = { pullRequest: 12, branch: 'fix-login' };
    for (const column of ['Review', 'Done']) {
      const step = followStep(boardWith(column, fields), 'card', 'fix-login', pull('CLOSED'));
      expect(step.column).toBe('Doing');
      expect(card(step.board)?.comments?.at(-1)?.body).toMatch(/^Pull request #12 closed without merging: .*; back to Doing$/);
    }
    const todo = followStep(boardWith('Todo', fields), 'card', 'fix-login', pull('CLOSED'));
    expect(todo.column).toBeNull();
    expect(card(todo.board)?.comments?.at(-1)?.body).toBe('Pull request #12 closed without merging: Fix the login race https://github.com/o/r/pull/12');
    const closed = { ...fields, comments: [said('CLOSED')] };
    expect(followStep(boardWith('Done', closed), 'card', 'fix-login', pull('CLOSED'))).toEqual({ board: null, column: null });
  });

  it('moves a card back into Review when its closed pull request reopens', () => {
    const fields = { pullRequest: 12, branch: 'fix-login', comments: [said('OPEN'), said('CLOSED')] };
    const step = followStep(boardWith('Doing', fields), 'card', 'fix-login', pull('OPEN'));
    expect(step.column).toBe('Review');
    expect(card(step.board)?.comments?.at(-1)?.body).toMatch(/^Pull request #12 opened: /);
  });

  it('follows a second pull request on the same branch', () => {
    const fields = { pullRequest: 12, branch: 'fix-login', comments: [said('CLOSED')] };
    const step = followStep(boardWith('Doing', fields), 'card', 'fix-login', pull('OPEN', 13));
    expect(step.column).toBe('Review');
    expect(card(step.board)?.pullRequest).toBe(13);
  });

  it('does nothing for a branch with no pull request, or a card gone from the board', () => {
    expect(followStep(boardWith('Doing'), 'card', 'fix-login', null)).toEqual({ board: null, column: null });
    expect(followStep(boardWith('Doing'), 'gone', 'fix-login', pull('OPEN'))).toEqual({ board: null, column: null });
  });
});
