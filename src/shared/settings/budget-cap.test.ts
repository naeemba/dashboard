import { describe, expect, it } from 'vitest';
import type { Settings } from './settings';
import { paceDay, todaysCap } from './budget-cap';

// Local times, so the calendar days the pace counts are the same in any time zone the tests run in.
const RESET = new Date(2026, 10, 27, 15, 30).getTime(); // Friday 15:30, when this window ends
const TUESDAY = new Date(2026, 10, 24, 11, 0).getTime();

describe('paceDay', () => {
  it('is day 1 from the reset until midnight, then a day for each calendar day begun', () => {
    const lastReset = RESET - 7 * 24 * 3_600_000;
    expect(paceDay(RESET, lastReset + 60_000)).toBe(1);
    expect(paceDay(RESET, new Date(2026, 10, 20, 23, 59).getTime())).toBe(1);
    expect(paceDay(RESET, new Date(2026, 10, 21, 0, 0).getTime())).toBe(2);
    expect(paceDay(RESET, TUESDAY)).toBe(5);
    expect(paceDay(RESET, RESET - 60_000)).toBe(7);
  });

  it('counts from a reset already past, the window that began then', () => {
    expect(paceDay(RESET, RESET + 60_000)).toBe(1);
  });
});

describe('todaysCap', () => {
  const budget = (limit: Settings['budget']['limit'], weeklyCap: number | null, dailyShare: number | null = null): Settings['budget'] => ({ limit, weeklyCap, dailyShare });

  it('says which part is missing: the limit, the cap or the reset', () => {
    expect(todaysCap(budget('none', 50), RESET, TUESDAY)).toEqual({ missing: 'limit' });
    expect(todaysCap(budget('cap', null), RESET, TUESDAY)).toEqual({ missing: 'cap' });
    expect(todaysCap(budget('pace', null), undefined, TUESDAY)).toEqual({ missing: 'reset' });
  });

  it('holds a cap as set, and a pace to its day, never past 100', () => {
    expect(todaysCap(budget('cap', 74), undefined, TUESDAY)).toEqual({ cap: 74, named: 'weekly cap 74%' });
    expect(todaysCap(budget('pace', null), RESET, TUESDAY)).toMatchObject({ cap: 71.4 });
    expect(todaysCap(budget('pace', null, 30), RESET, RESET - 60_000)).toMatchObject({ cap: 100 });
  });
});
