import { describe, expect, it } from 'vitest';
import { boardWith, formerBoard, withPullRequests } from './test-board';
import { setBranch, setMilestone, newColumn, type Board } from './board';
import {
  ALL_CARDS, UNPLANNED, milestoneFrom, milestoneNames, milestoneStatus, nextView, shownView, statusText, storedMilestone,
  switcherRows, viewFromStored, closedFromStored, viewShowing, type MilestoneView,
} from './milestones';

// Each card's id is its title; `plan` gives them milestones by id.
function plan(board: Board, milestones: Record<string, string>): Board {
  return Object.entries(milestones).reduce((next, [id, name]) => setMilestone(next, [id], name, { column: 0, card: 0 }).board, board);
}

function columns(cards: Record<string, string[]>): Board {
  return {
    columns: formerBoard().columns.map((column) => ({
      ...column,
      cards: (cards[column.name] ?? []).flatMap((id) => boardWith('Todo', id).columns[1].cards),
    })),
  };
}

const named = (name: string): MilestoneView => ({ kind: 'named', name });

describe('milestoneFrom', () => {
  it('reads a name, a parent and a child, and clears on an empty box', () => {
    expect(milestoneFrom(' 2.85 ')).toEqual({ milestone: '2.85' });
    expect(milestoneFrom('v3 /  phase   1')).toEqual({ milestone: 'v3/phase 1' });
    expect(milestoneFrom('  ')).toEqual({ milestone: undefined });
  });

  it('refuses two slashes and an empty side', () => {
    expect(milestoneFrom('a/b/c')).toHaveProperty('refused');
    expect(milestoneFrom('/beta')).toHaveProperty('refused');
  });
});

describe('storedMilestone', () => {
  it('reads a number YAML made of a hand-written name as that name', () => {
    expect(storedMilestone(2.85)).toBe('2.85');
    expect(storedMilestone('a/b/c')).toBeUndefined();
    expect(storedMilestone(null)).toBeUndefined();
  });
});

describe('the switcher', () => {
  const board = plan(columns({ Todo: ['a', 'b', 'c', 'd'], Done: ['e'] }), { a: 'v3/beta', b: 'v3/alpha', c: '2.85', e: '2.84' });

  it('lists a parent a child implies, its children under it in name order', () => {
    expect(milestoneNames(board)).toEqual(['2.84', '2.85', 'v3', 'v3/alpha', 'v3/beta']);
  });

  it('offers each open milestone, then unplanned and all, counting the cards still open', () => {
    const rows = switcherRows(board, ['2.84']);
    expect(rows.map((row) => `${row.child ? '  ' : ''}${row.label} ${row.open}`)).toEqual([
      '2.85 1', 'v3 2', '  v3/alpha 1', '  v3/beta 1', 'unplanned 1', 'all 4',
    ]);
  });

  it('closing a parent closes its children', () => {
    expect(switcherRows(board, ['v3']).map((row) => row.label)).toEqual(['2.84', '2.85', 'unplanned', 'all']);
  });

  it('the cycle key walks the rows and wraps', () => {
    const rows = switcherRows(board, []);
    expect(nextView(rows, named('v3/beta'))).toEqual(UNPLANNED);
    expect(nextView(rows, ALL_CARDS)).toEqual(named('2.84'));
  });

  it('a remembered milestone the switcher no longer offers shows every card', () => {
    expect(shownView(board, ['2.85'], named('2.85'))).toEqual(ALL_CARDS);
    expect(shownView(board, [], named('2.85'))).toEqual(named('2.85'));
    expect(shownView(board, [], named('gone'))).toEqual(ALL_CARDS);
  });

  it('a card picked by the search is shown in its own milestone, or all when that is closed', () => {
    const [card] = board.columns[1].cards;
    expect(viewShowing(card, named('2.85'), [])).toEqual(named('v3/beta'));
    expect(viewShowing(card, named('v3'), [])).toEqual(named('v3'));
    expect(viewShowing(card, UNPLANNED, ['v3'])).toEqual(ALL_CARDS);
    expect(viewShowing(board.columns[1].cards[3], named('v3'), [])).toEqual(UNPLANNED);
  });
});

describe('milestoneStatus', () => {
  const board = plan(withPullRequests(columns({ Todo: ['t1', 't2'], Doing: ['w'], Review: ['r1', 'r2'], Done: ['d'], Cancelled: ['x'], Backlog: ['other'] })), {
    t1: 'v3/beta', t2: 'v3/alpha', w: 'v3/alpha', r1: 'v3/beta', r2: 'v3/beta', d: 'v3/alpha', x: 'v3',
  });

  it('a parent sums its children: done of every card but Cancelled, a card in Review and a worker asking', () => {
    const status = milestoneStatus(board, named('v3'), { asking: new Set(['w']), failing: new Set(), ended: new Set() });
    expect(status).toMatchObject({ done: 1, total: 6, needsYou: 3 });
    expect(status.next?.id).toBe('t1');
    expect(statusText(status)).toBe('1/6 done · 3 need you · next: t1');
  });

  it('counts a card whose checks failed, the same cards the needs me filter keeps', () => {
    const status = milestoneStatus(board, named('v3'), { asking: new Set(), failing: new Set(['w']), ended: new Set() });
    expect(status.needsYou).toBe(3);
  });

  it('counts by the type of every column, whatever their names', () => {
    const [ideas, shipped, released, dropped] = board.columns[1].cards.concat(board.columns[4].cards);
    const typed = { columns: [
      newColumn('Ideas', [ideas]), newColumn('Shipped', [shipped], { type: 'finished' }),
      newColumn('Released', [released], { type: 'finished' }), newColumn('Dropped', [dropped], { type: 'cancelled' }),
    ] };
    expect(milestoneStatus(typed, named('v3'), { asking: new Set(), failing: new Set(), ended: new Set() })).toMatchObject({ done: 2, total: 3 });
  });

  it('a child counts only its own', () => {
    const status = milestoneStatus(board, named('v3/alpha'), { asking: new Set(), failing: new Set(), ended: new Set() });
    expect(statusText(status)).toBe('1/3 done · next: t2');
  });

  it('takes the next card from the last not started column, whatever its name', () => {
    const [one, two] = board.columns[1].cards;
    const ideas = newColumn('Ideas', [one], { type: 'not started' });
    const text = (...columns: Board['columns']) =>
      statusText(milestoneStatus({ columns }, ALL_CARDS, { asking: new Set(), failing: new Set(), ended: new Set() }));
    expect(text(ideas, newColumn('Picked', [two], { type: 'not started' }), newColumn('Building', []))).toBe('0/2 done · next: t2');
    expect(text(ideas, newColumn('Picked', [], { type: 'not started' }))).toBe('0/1 done · no next card in Picked');
    expect(text(newColumn('Building', [one]))).toBe('0/1 done');
  });

  it('takes the first card without a branch as the next one', () => {
    const started = setBranch(boardWith('Todo', 'started', 'waiting'), { column: 1, card: 0 }, 'started-work').board;
    const status = milestoneStatus(started, ALL_CARDS, { asking: new Set(), failing: new Set(), ended: new Set() });
    expect(status.next?.id).toBe('waiting');
    const onlyStarted = setBranch(started, { column: 1, card: 1 }, 'waiting-work').board;
    expect(statusText(milestoneStatus(onlyStarted, ALL_CARDS, { asking: new Set(), failing: new Set(), ended: new Set() }))).toBe('0/2 done · no next card in Todo');
  });

  it('says so when Todo has no card of it to start', () => {
    expect(statusText(milestoneStatus(board, UNPLANNED, { asking: new Set(), failing: new Set(), ended: new Set() }))).toBe('0/1 done · no next card in Todo');
  });
});

describe('viewFromStored', () => {
  it('reads back what was kept, and every card for anything else', () => {
    expect(viewFromStored(JSON.stringify(named('v3')))).toEqual(named('v3'));
    expect(viewFromStored(JSON.stringify(UNPLANNED))).toEqual(UNPLANNED);
    expect(viewFromStored(null)).toEqual(ALL_CARDS);
    expect(viewFromStored('{')).toEqual(ALL_CARDS);
  });
});

describe('closedFromStored', () => {
  it('reads back the names kept, and none for anything else', () => {
    expect(closedFromStored(JSON.stringify(['v3', '2.85']))).toEqual(['v3', '2.85']);
    expect(closedFromStored(null)).toEqual([]);
    expect(closedFromStored(JSON.stringify({ v3: true }))).toEqual([]);
    expect(closedFromStored(JSON.stringify(['v3', 4, null]))).toEqual(['v3']);
    expect(closedFromStored('[')).toEqual([]);
  });
});
