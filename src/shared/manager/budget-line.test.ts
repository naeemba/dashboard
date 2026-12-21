import { describe, expect, it } from 'vitest';
import type { Settings } from '../settings/settings';
import { budgetLine, shortAge } from './budget-line';

const NOW = Date.parse('2026-11-16T12:00:00Z');
const MINUTE = 60_000;
const reading = (usedPercentage: number, at: number, resetsAt?: number) => JSON.stringify({
  usedPercentage, at: new Date(at).toISOString(), ...(resetsAt === undefined ? {} : { resetsAt: new Date(resetsAt).toISOString() }),
});
const cap = (weeklyCap: number | null): Settings['budget'] => ({ limit: 'cap', weeklyCap, dailyShare: null });

// Local times, so the pace's calendar days are the same in any time zone the tests run in.
const RESET = new Date(2026, 10, 27, 15, 30).getTime(); // Friday 15:30, when this window ends
const TUESDAY = new Date(2026, 10, 24, 11, 0).getTime();

describe('budgetLine', () => {
  it('is green only for a fresh reading under the cap, and red at or over it', () => {
    expect(budgetLine({ reading: reading(41, NOW - 3 * MINUTE), budget: cap(50) }, NOW))
      .toEqual({ used: 41, cap: 50, state: 'under', text: '41% of week · weekly cap 50% · under' });
    expect(budgetLine({ reading: reading(50, NOW), budget: cap(50) }, NOW)).toMatchObject({ state: 'over', text: '50% of week · weekly cap 50% · at the cap' });
    expect(budgetLine({ reading: reading(52.5, NOW), budget: cap(50) }, NOW).text).toBe('52.5% of week · weekly cap 50% · 2.5 points over the cap');
  });

  it('marks the pace as the cap for today', () => {
    expect(budgetLine({ reading: reading(30, TUESDAY, RESET), budget: { limit: 'pace', weeklyCap: null, dailyShare: null } }, TUESDAY))
      .toMatchObject({ cap: 71.4, state: 'under', text: "30% of week · today's cap 71.4% (pace, day 5 of 7 since the reset) · under" });
  });

  it('says how old a stale reading is instead of a verdict, over or under', () => {
    expect(budgetLine({ reading: reading(10, NOW - 40 * MINUTE), budget: cap(50) }, NOW))
      .toMatchObject({ used: 10, state: 'stale', text: '10% of week · weekly cap 50% · reading 40m old' });
    expect(budgetLine({ reading: reading(90, NOW - 3 * 60 * MINUTE), budget: cap(50) }, NOW).state).toBe('stale');
    expect(budgetLine({ reading: reading(10, NOW - 30 * MINUTE), budget: cap(50) }, NOW).state).toBe('under');
  });

  it('draws the share with no verdict when no cap applies', () => {
    expect(budgetLine({ reading: reading(41, NOW), budget: { limit: 'none', weeklyCap: null, dailyShare: null } }, NOW))
      .toEqual({ used: 41, cap: null, state: 'unknown', text: '41% of week · no limit set' });
    expect(budgetLine({ reading: reading(41, NOW), budget: cap(null) }, NOW).text).toBe('41% of week · no weekly cap set');
    expect(budgetLine({ reading: reading(41, NOW), budget: { limit: 'pace', weeklyCap: null, dailyShare: null } }, NOW).text)
      .toBe('41% of week · a pace, with no reset time');
    expect(budgetLine({ reading: reading(41, NOW - 40 * MINUTE), budget: cap(null) }, NOW))
      .toEqual({ used: 41, cap: null, state: 'stale', text: '41% of week · no weekly cap set · reading 40m old' });
  });

  it('has no bar before the first read, with no file, a broken one or one dated ahead', () => {
    expect(budgetLine(undefined, NOW)).toEqual({ used: null, cap: null, state: 'unknown', text: 'week …' });
    for (const text of [null, '{', '{"usedPercentage":64}', reading(10, NOW + 10 * MINUTE)]) {
      expect(budgetLine({ reading: text, budget: cap(50) }, NOW)).toEqual({ used: null, cap: null, state: 'unknown', text: 'week: no reading' });
    }
    expect(budgetLine({ reading: reading(10, NOW + 4 * MINUTE), budget: cap(50) }, NOW).state).toBe('under');
  });
});

describe('shortAge', () => {
  it('counts minutes, then hours, then days', () => {
    expect([0, 59 * MINUTE, 60 * MINUTE, 47 * 60 * MINUTE, 48 * 60 * MINUTE].map(shortAge)).toEqual(['0m', '59m', '1h', '47h', '2d']);
  });
});
