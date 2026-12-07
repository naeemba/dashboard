import { describe, expect, it } from 'vitest';
import type { ChatMeasure, RateLimits } from '../../shared/chat/chat-status';
import { money, resetText, usageSections, type UsageRow } from './chat-usage';
import type { Settings } from '../../shared/settings/settings';
import { NO_USAGE, type UsageSnapshot } from '../../shared/usage/usage';

// Wednesday 2 December 2026, 10:00 local time.
const NOW = new Date(2026, 11, 2, 10, 0).getTime();
const at = (days: number, hours: number) => new Date(NOW + days * 24 * 3_600_000 + hours * 3_600_000).toISOString();
const window = (utilization: number | null, resets_at: string | null = null) => ({ utilization, resets_at });
const empty = { categories: [], memoryFiles: [], mcpTools: [], all: { memoryFiles: [], mcpTools: [], skills: [], agents: [] } };

function measureWith(limits: RateLimits | null, rest: Partial<ChatMeasure> = {}): ChatMeasure {
  return {
    context: { percentage: 7, used: 70_000, size: 1_000_000 }, model: 'Opus 5.5',
    fiveHour: null, sevenDay: { percentage: 40, resetsAt: at(3, 0) },
    plan: { subscription: 'max', limits }, breakdown: empty, at: NOW - 3 * 60_000, ...rest,
  };
}
const capped: Settings['budget'] = { limit: 'cap', weeklyCap: 50, dailyShare: null };
const names = (rows: UsageRow[]) => rows.map((row) => row.name);
const rowsOf = (measure: ChatMeasure, usage: UsageSnapshot = NO_USAGE, budget: Settings['budget'] = capped) =>
  usageSections(measure, budget, usage, NOW);

describe('usageSections', () => {
  it('lists every window the session reported, by name, and leaves out the ones it did not', () => {
    const [windows] = rowsOf(measureWith({
      five_hour: window(25.9, at(0, 3)), seven_day: window(40), seven_day_opus: null, seven_day_sonnet: window(null),
      seven_day_oauth_apps: window(2), model_scoped: [{ display_name: 'Fable', utilization: 91, resets_at: at(3, 0) }],
    }));
    expect(names(windows.rows)).toEqual(['5-hour', '7-day', '7-day OAuth apps', '7-day Fable']);
    expect(windows.rows[0]).toMatchObject({ percentage: 25.9, tone: 'green', value: '25%', detail: 'resets 1:00pm' });
    expect(windows.rows[3]).toMatchObject({ tone: 'red', value: '91%', detail: 'resets Sat 10:00am' });
  });

  it('reads extra usage in the currency, and whether it is on', () => {
    const [windows] = rowsOf(measureWith({ extra_usage: { is_enabled: true, monthly_limit: 5000, used_credits: 1234, utilization: 24.7, currency: 'USD' } }));
    expect(windows.rows).toEqual([{ key: 'extra', name: 'Extra usage', percentage: 24.7, tone: 'green', value: '24%', detail: 'on · $12.34 of $50.00' }]);
    const [off] = rowsOf(measureWith({ extra_usage: { is_enabled: false, monthly_limit: null, used_credits: null, utilization: null } }));
    expect(off.rows[0]).toMatchObject({ percentage: null, value: '', detail: 'off' });
    const [unlimited] = rowsOf(measureWith({ extra_usage: { is_enabled: true, monthly_limit: null, used_credits: 250, utilization: null } }));
    expect(unlimited.rows[0]).toMatchObject({ detail: 'on · $2.50 spent, no monthly limit' });
  });

  it('says in one line that a session on an API key has no plan limits, and when it gave no answer', () => {
    const [apiKey] = rowsOf(measureWith(null, { plan: { subscription: null, limits: null } }));
    expect(apiKey.rows).toEqual([expect.objectContaining({ value: 'none', detail: 'the session runs on an API key or another provider' })]);
    const [unanswered, plan] = rowsOf(measureWith(null, { plan: null }));
    expect(unanswered.rows).toEqual([expect.objectContaining({ value: 'unknown' })]);
    expect(names(plan.rows)).toEqual(['Budget', 'Measured']);
    expect(names(rowsOf(measureWith({}, { plan: { subscription: null, limits: {} } }))[1].rows)).toEqual(['Budget', 'Measured']);
    expect(names(rowsOf(measureWith({}))[0].rows)).toEqual(['Plan limits']);
  });

  it('names the plan, holds the 7-day figure to the budget and says how old the reading is', () => {
    const [, plan] = rowsOf(measureWith({}));
    expect(plan.rows).toEqual([
      expect.objectContaining({ name: 'Plan', value: 'Max' }),
      expect.objectContaining({ name: 'Budget', value: 'under', detail: '40% used, weekly cap 50%' }),
      expect.objectContaining({ name: 'Measured', value: '9:57am', detail: '3 minutes ago' }),
    ]);
    const budget = (measure: ChatMeasure, limit: Parameters<typeof rowsOf>[2]) => rowsOf(measure, NO_USAGE, limit)[1].rows[1];
    expect(budget(measureWith({}, { sevenDay: { percentage: 50, resetsAt: null } }), capped)).toMatchObject({ value: 'over' });
    expect(budget(measureWith({}, { sevenDay: null }), capped)).toMatchObject({ value: 'unknown' });
    expect(budget(measureWith({}), { limit: 'none', weeklyCap: null, dailyShare: null })).toMatchObject({ value: 'none', detail: 'no limit set' });
    // Reset on Saturday: Wednesday is day 5 of the pace's 7, at 10% a day.
    expect(budget(measureWith({}), { limit: 'pace', weeklyCap: null, dailyShare: 10 })).toMatchObject({ value: 'under', detail: "40% used, today's cap 50% (pace, day 5 of 7 since the reset)" });
    expect(budget(measureWith({}, { sevenDay: { percentage: 40, resetsAt: null } }), { limit: 'pace', weeklyCap: null, dailyShare: null })).toMatchObject({ value: 'unknown' });
  });

  it("lists each project's tokens today and this week, busiest first, and says when nothing was counted", () => {
    const totals = (week: number) => ({ fiveHours: 0, week, allTime: week });
    const usage: UsageSnapshot = {
      ...NO_USAGE,
      projects: { '/work/api': totals(2_000_000), '/work/dashboard': totals(9_000_000), '/work/idle': totals(0) },
      days: { '/work/dashboard': [1, 0, 1_500_000, 0, 0, 0, 0] },
    };
    expect(rowsOf(measureWith({}), usage)[2].rows.map((row) => [row.name, row.value, row.detail])).toEqual([
      ['dashboard', '1.5M today', '9M this week'],
      ['api', '0 today', '2M this week'],
    ]);
    expect(names(rowsOf(measureWith({}))[2].rows)).toEqual(['Nothing counted']);
  });
});

describe('resetText', () => {
  it('says the clock within a day, the weekday further off, and nothing for no time', () => {
    expect(resetText(at(0, 23), NOW)).toBe('resets 9:00am');
    expect(resetText(at(1, 1), NOW)).toBe('resets Thu 11:00am');
    expect(resetText(null, NOW)).toBeNull();
    expect(resetText('soon', NOW)).toBeNull();
  });
});

describe('money', () => {
  it('reads minor units in the currency, and a code it does not know as reported', () => {
    expect(money(1234, null)).toBe('$12.34');
    expect(money(500, 'JPY')).toBe('¥500');
    expect(money(7, 'NOPE?')).toBe('7 NOPE?');
  });
});
