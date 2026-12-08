import { describe, expect, it } from 'vitest';
import { BUDGET_LET_GO, budgetHoldText, budgetNotices } from './budget-hold';
import { NO_WAITS, type QueueEntry } from './pane-pool';

const review = (id: string, dispatcherPath: string): QueueEntry => ({
  id, dispatcherPath, projectPath: dispatcherPath, cardId: `card-${id}`, after: null, returnTo: null,
  queuedAt: '2026-12-06T17:04:00.000Z', work: { kind: 'review' },
});
const OVER = '45% of the 7-day usage used, weekly cap 42%, read just now: 3 points over the cap: a cap above 45% lets it go (`budget --cap <n>`)';
const q1 = review('q1', '/work/ledger');
const q2 = review('q2', '/work/pragma');

describe('budgetNotices', () => {
  it('tells each main with a start held once, and puts the line on the status bar to stay', () => {
    const first = budgetNotices(null, OVER, [q1], NO_WAITS);
    const text = budgetHoldText(OVER, [q1]);
    expect(text).toBe(`The usage cap holds the queue: ${OVER}. Held: q1 review card-q1 in ledger.`);
    expect(first).toEqual({ held: new Set(['/work/ledger']), holds: new Set(['q1']), tell: [{ path: '/work/ledger', text }], status: { text, stays: true } });
    // The figures moved and another review of the same main queued: nothing new to say.
    expect(budgetNotices(first.held, '46% …', [q1, review('q3', '/work/ledger')], NO_WAITS)).toEqual({ held: first.held, holds: new Set(['q1', 'q3']), tell: [], status: null });
    // Another project's start queued while the cap holds: its main is told, the bar left as it is.
    const second = budgetNotices(first.held, OVER, [q1, q2], NO_WAITS);
    expect(second.tell).toEqual([{ path: '/work/pragma', text: budgetHoldText(OVER, [q1, q2]) }]);
    expect(second.status).toBeNull();
    expect(second.held).toEqual(new Set(['/work/ledger', '/work/pragma']));
  });

  it('names only the starts the cap holds, not one waiting on a reason of its own', () => {
    const waits = { all: OVER, each: new Map([['q2', 'after "Fix it"']]) };
    const said = budgetNotices(null, OVER, [q1, q2], waits);
    expect(said.tell).toEqual([{ path: '/work/ledger', text: budgetHoldText(OVER, [q1]) }]);
    expect(said.holds).toEqual(new Set(['q1']));
  });

  it('tells every main it told when the cap lets go, and passes the line on the bar', () => {
    expect(budgetNotices(new Set(['/work/ledger', '/work/pragma']), null, [], NO_WAITS)).toEqual({
      held: null,
      holds: new Set(),
      tell: [{ path: '/work/ledger', text: BUDGET_LET_GO }, { path: '/work/pragma', text: BUDGET_LET_GO }],
      status: { text: BUDGET_LET_GO, stays: false },
    });
    expect(budgetNotices(null, null, [q1], NO_WAITS)).toEqual({ held: null, holds: new Set(), tell: [], status: null });
  });

  // Unasked, the cap may still hold behind the total cap: only an empty queue holds nothing.
  it('changes nothing unasked, but clears the bar once the queue is empty', () => {
    const held = new Set(['/work/ledger']);
    expect(budgetNotices(held, undefined, [q1], NO_WAITS)).toEqual({ held, holds: new Set(['q1']), tell: [], status: null });
    expect(budgetNotices(held, undefined, [], NO_WAITS)).toEqual({ held: null, holds: new Set(), tell: [], status: { text: '', stays: false } });
    expect(budgetNotices(null, undefined, [], NO_WAITS)).toEqual({ held: null, holds: new Set(), tell: [], status: null });
  });
});
