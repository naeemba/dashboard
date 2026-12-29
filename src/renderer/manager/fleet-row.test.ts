import { describe, expect, it } from 'vitest';
import { type Board, type Card, newColumn } from '../../shared/board/board';
import type { PullRequestShown } from '../../shared/board/pull-request-status';
import type { PaneSummary } from '../../shared/manager/manager';
import {
  cardCounts, fleetState, lastEvent, openPullRequests, pullRequestText, workerGroups,
} from './fleet-row';

const card = (id: string, fields: Partial<Card> = {}): Card => ({
  id, title: id, notes: '', priority: 'medium', parent: null, ...fields,
});

const board = (columns: Record<string, Card[]>): Board => ({
  columns: Object.entries(columns).map(([name, cards]) => (newColumn(name, cards))),
});

const pane = (fields: Partial<PaneSummary> = {}): PaneSummary => ({
  index: 0, name: 'terminal 1', state: 'quiet', answers: 'character', lastPrintedAt: 0, silentSince: null,
  worker: null, tokens: 0, memory: undefined, tail: () => [], ...fields,
});

describe('fleetState', () => {
  it('counts no pane a main did not dispatch, main itself or a shell', () => {
    expect(fleetState(pane({ state: 'waiting' }))).toBeNull();
  });

  it('folds the roster\'s seven states into four', () => {
    const states = (['working', 'stalled', 'paused', 'limited', 'blocked', 'done', 'idle'] as const)
      .map((worker) => fleetState(pane({ worker })));
    expect(states).toEqual(['working', 'working', 'paused', 'paused', 'asking', 'idle', 'idle']);
  });

  // The pane rings before the roster's next sweep says anything.
  it('calls a worker whose pane is waiting on an answer asking, whatever its hooks said', () => {
    expect(fleetState(pane({ worker: 'working', state: 'waiting' }))).toBe('asking');
  });
});

describe('workerGroups', () => {
  it('counts each state with a worker in it, working first and idle last', () => {
    const panes = [
      pane(), pane({ worker: 'idle' }), pane({ worker: 'working' }), pane({ worker: 'blocked' }), pane({ worker: 'working' }),
    ];
    expect(workerGroups(panes)).toEqual([
      { state: 'working', count: 2 }, { state: 'asking', count: 1 }, { state: 'idle', count: 1 },
    ]);
  });
});

describe('cardCounts', () => {
  it('always gives Todo, Doing and Review, nought for an empty or missing column, so the row lines up', () => {
    expect(cardCounts(board({ Backlog: [card('x')], Todo: [card('a'), card('b')], Review: [card('c')], Done: [card('d')] })))
      .toEqual([{ name: 'Todo', count: 2 }, { name: 'Doing', count: 0 }, { name: 'Review', count: 1 }]);
  });

  it('gives noughts for a board not read yet', () => {
    expect(cardCounts(undefined).map((column) => column.count)).toEqual([0, 0, 0]);
  });

  it('counts a card split into subtasks as one piece of work', () => {
    expect(cardCounts(board({ Todo: [card('a'), card('b', { parent: 'a' }), card('c', { parent: 'a' })] }))[0].count).toBe(1);
  });

  // Otherwise the piece in hand shows no Doing at all while its parent waits in Todo.
  it('counts a subtask that has moved to a column its parent is not in', () => {
    const counted = cardCounts(board({ Todo: [card('a'), card('b', { parent: 'a' })], Doing: [card('c', { parent: 'a' })] }));
    expect(counted.map((column) => column.count)).toEqual([1, 1, 0]);
  });
});

describe('openPullRequests', () => {
  const pulls: Record<string, PullRequestShown> = {
    a: { status: 'approved', url: 'u' }, b: { status: 'failed', url: 'u' }, c: { status: 'merged', url: 'u' },
  };

  it('lists the ones still in play, red first, then by number, with or without a status', () => {
    const shown = openPullRequests(board({
      Doing: [card('n', { pullRequest: 7 }), card('a', { pullRequest: 41 }), card('b', { pullRequest: 42 }), card('none')],
      Review: [card('c', { pullRequest: 5 })],
      Done: [card('d', { pullRequest: 3 })],
    }), pulls);
    expect(shown.map(({ number, status }) => ({ number, status }))).toEqual([{ number: 42, status: 'failed' }, { number: 7, status: null }, { number: 41, status: 'approved' }]);
  });

  it('lists none for a board not read yet', () => {
    expect(openPullRequests(undefined, pulls)).toEqual([]);
  });
});

describe('pullRequestText', () => {
  it('puts the board\'s glyph after the number, and nothing when there is no status', () => {
    expect(pullRequestText({ number: 41, status: 'failed', title: 'x' })).toBe('#41 ✗');
    expect(pullRequestText({ number: 7, status: null, title: 'x' })).toBe('#7');
  });
});

describe('lastEvent', () => {
  it('is null when nothing has a time', () => {
    expect(lastEvent([pane({ lastPrintedAt: 9_000 })], board({ Todo: [card('a')] }), {})).toBeNull();
  });

  it('takes the newest of a card change, a pull request turning, a pane asking or dying and a stall', () => {
    const cards = board({ Review: [card('a', { updatedAt: new Date(1_000).toISOString() })] });
    const pulls: Record<string, PullRequestShown> = { a: { status: 'failed', url: 'u', since: 2_000, turned: true } };
    expect(lastEvent([], cards, {})).toEqual({ kind: 'card in Review', at: 1_000 });
    expect(lastEvent([], cards, pulls)).toEqual({ kind: 'checks failed', at: 2_000 });
    expect(lastEvent([pane({ worker: 'working', state: 'waiting', lastPrintedAt: 3_000 })], cards, pulls))
      .toEqual({ kind: 'asked', at: 3_000 });
    expect(lastEvent([pane({ worker: 'done', state: 'exited', lastPrintedAt: 3_000 })], cards, pulls))
      .toEqual({ kind: 'exited', at: 3_000 });
    expect(lastEvent([pane({ silentSince: 4_000 })], cards, pulls)).toEqual({ kind: 'stalled', at: 4_000 });
  });

  // After a restart main finds every open pull request at once; finding one is not its status turning.
  it('does not count a pull request status main found rather than saw turn', () => {
    const cards = board({ Review: [card('a', { updatedAt: new Date(1_000).toISOString() })] });
    expect(lastEvent([], cards, { a: { status: 'failed', url: 'u', since: 2_000, turned: false } }))
      .toEqual({ kind: 'card in Review', at: 1_000 });
  });

  // Main finishing a turn, or a shell exiting, is no worker doing anything.
  it('does not count a pane no main dispatched asking or exiting', () => {
    expect(lastEvent([pane({ state: 'waiting', lastPrintedAt: 3_000 }), pane({ state: 'exited', lastPrintedAt: 3_000 })], undefined, {}))
      .toBeNull();
  });

  // A spinner prints every second, and would make every project's last event `just now`.
  it('does not count a quiet pane printing', () => {
    expect(lastEvent([pane({ lastPrintedAt: 9_000 })], board({ Todo: [card('a', { updatedAt: new Date(1_000).toISOString() })] }), {}))
      .toEqual({ kind: 'card in Todo', at: 1_000 });
  });
});
