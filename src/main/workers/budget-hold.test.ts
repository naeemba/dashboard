import { describe, expect, it } from 'vitest';
import { BUDGET_LET_GO, budgetHoldText, budgetNotices, LIMIT_LET_GO } from './budget-hold';
import { informationOnly, noticeText } from '../chat/notice-hold';
import { limitHoldText } from './usage-limit';
import { NO_WAITS, type QueueEntry } from './pane-pool';

const review = (id: string, dispatcherPath: string): QueueEntry => ({
  id, dispatcherPath, projectPath: dispatcherPath, cardId: `card-${id}`, after: null, returnTo: null,
  queuedAt: '2026-12-06T17:04:00.000Z', work: { kind: 'review' },
});
const OVER = '45% of the 7-day usage used, weekly cap 42%, read just now: 3 points over the cap: a cap above 45% lets it go (`budget --cap <n>`)';
const q1 = review('q1', '/work/ledger');
const q2 = review('q2', '/work/pragma');
const LIMITED = limitHoldText('4:40pm');

describe('budgetNotices', () => {
  it('tells each main with a start held once, and puts the line on the status bar to stay', () => {
    const first = budgetNotices(null, OVER, [q1], NO_WAITS);
    const text = budgetHoldText(OVER, [q1]);
    expect(text).toBe(`The usage cap holds the queue: ${OVER}. Held: q1 review card-q1 in ledger.`);
    expect(first).toEqual({ held: { paths: new Set(['/work/ledger']), limit: false }, holds: new Set(['q1']), tell: [{ path: '/work/ledger', text }], status: { text, stays: true } });
    // The figures moved and another review of the same main queued: nothing new to say.
    expect(budgetNotices(first.held, '46% …', [q1, review('q3', '/work/ledger')], NO_WAITS)).toEqual({ held: first.held, holds: new Set(['q1', 'q3']), tell: [], status: null });
    // Another project's start queued while the cap holds: its main is told, the bar left as it is.
    const second = budgetNotices(first.held, OVER, [q1, q2], NO_WAITS);
    expect(second.tell).toEqual([{ path: '/work/pragma', text: budgetHoldText(OVER, [q1, q2]) }]);
    expect(second.status).toBeNull();
    expect(second.held).toEqual({ paths: new Set(['/work/ledger', '/work/pragma']), limit: false });
  });

  it('names only the starts the cap holds, not one waiting on a reason of its own', () => {
    const waits = { all: OVER, each: new Map([['q2', 'after "Fix it"']]) };
    const said = budgetNotices(null, OVER, [q1, q2], waits);
    expect(said.tell).toEqual([{ path: '/work/ledger', text: budgetHoldText(OVER, [q1]) }]);
    expect(said.holds).toEqual(new Set(['q1']));
  });

  it('tells every main it told when the cap lets go, and passes the line on the bar', () => {
    expect(budgetNotices({ paths: new Set(['/work/ledger', '/work/pragma']), limit: false }, null, [], NO_WAITS)).toEqual({
      held: null,
      holds: new Set(),
      tell: [{ path: '/work/ledger', text: BUDGET_LET_GO }, { path: '/work/pragma', text: BUDGET_LET_GO }],
      status: { text: BUDGET_LET_GO, stays: false },
    });
    expect(budgetNotices(null, null, [q1], NO_WAITS)).toEqual({ held: null, holds: new Set(), tell: [], status: null });
  });

  it('says the usage limit in its own words, information only, and tells again when the cap takes over', () => {
    const text = budgetHoldText(LIMITED, [q1]);
    expect(text).toEqual(informationOnly(`Claude's usage limit is reached until 4:40pm, so the queue starts nothing until then. Held: q1 review card-q1 in ledger.`));
    const first = budgetNotices(null, LIMITED, [q1], NO_WAITS);
    expect(first).toEqual({ held: { paths: new Set(['/work/ledger']), limit: true }, holds: new Set(['q1']), tell: [{ path: '/work/ledger', text }], status: { text: noticeText(text), stays: true } });
    const capped = budgetNotices(first.held, OVER, [q1], NO_WAITS);
    expect(capped.tell).toEqual([{ path: '/work/ledger', text: budgetHoldText(OVER, [q1]) }]);
    expect(capped.held).toEqual({ paths: new Set(['/work/ledger']), limit: false });
    expect(budgetNotices(first.held, null, [q1], NO_WAITS).tell).toEqual([{ path: '/work/ledger', text: LIMIT_LET_GO }]);
  });

  // Unasked, the cap may still hold behind the total cap: only an empty queue holds nothing.
  it('changes nothing unasked, but clears the bar once the queue is empty', () => {
    const held = { paths: new Set(['/work/ledger']), limit: false };
    expect(budgetNotices(held, undefined, [q1], NO_WAITS)).toEqual({ held, holds: new Set(['q1']), tell: [], status: null });
    expect(budgetNotices(held, undefined, [], NO_WAITS)).toEqual({ held: null, holds: new Set(), tell: [], status: { text: '', stays: false } });
    expect(budgetNotices(null, undefined, [], NO_WAITS)).toEqual({ held: null, holds: new Set(), tell: [], status: null });
  });
});
