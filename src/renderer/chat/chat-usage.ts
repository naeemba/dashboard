import { capital } from '../app/capital';
import { relativeAge, timeOf } from '../../shared/app/age';
import { todaysCap } from '../../shared/settings/budget-cap';
import { isOverCap } from '../../shared/usage/weekly-reading';
import type { Settings } from '../../shared/settings/settings';
import { formatTokens, WEEK_DAYS, weekdayIndex, type UsageSnapshot } from '../../shared/usage/usage';
import { baseName } from '../../shared/app/base-name';
import { clockTime, toneOf, type ChatMeasure, type PlanWindow, type RateLimits, type StatusTone } from '../../shared/chat/chat-status';

// The usage popup's rows, opened from the plan meters in a Claude screen's foot: every limit window
// the session reported, then the plan, the budget and how old the reading is, then the tokens the
// app counted itself by project. Read from the last measure, never asked again; a window the session
// did not report is left out rather than read as 0%. chat-usage-view.ts draws them.

// A row with a percentage draws a bar in its tone; one without is only read.
export type UsageRow = { key: string; name: string; percentage: number | null; tone: StatusTone | null; value: string; detail: string | null };

export type UsageSection = { title: string | null; rows: UsageRow[] };

// The fixed windows, in the order Claude Code's /usage lists them.
const WINDOWS: [keyof Omit<RateLimits, 'model_scoped' | 'extra_usage'>, string][] = [
  ['five_hour', '5-hour'], ['seven_day', '7-day'], ['seven_day_opus', '7-day Opus'],
  ['seven_day_sonnet', '7-day Sonnet'], ['seven_day_oauth_apps', '7-day OAuth apps'],
];

const DAY_MS = 24 * 3_600_000;

// "resets 7:20am" within a day, "resets Fri 3:30pm" further off, as a 7-day window usually is.
export function resetText(resetsAt: string | null, now: number): string | null {
  const at = timeOf(resetsAt ?? undefined);
  if (at === undefined) return null;
  const clock = clockTime(at);
  if (clock === null) return null;
  return at - now < DAY_MS ? `resets ${clock}` : `resets ${WEEK_DAYS[weekdayIndex(at)]} ${clock}`;
}

// A share as each row with one reads: its bar's length and tone, and the figure. Nothing for none.
function share(percentage: number | null): Pick<UsageRow, 'percentage' | 'tone' | 'value'> {
  return percentage === null ? { percentage, tone: null, value: '' } : { percentage, tone: toneOf(percentage), value: `${Math.floor(percentage)}%` };
}

function windowRow(key: string, name: string, window: PlanWindow, now: number): UsageRow[] {
  if (typeof window?.utilization !== 'number') return [];
  return [{ key, name, ...share(window.utilization), detail: resetText(window.resets_at, now) }];
}

// An amount in the currency's minor units, cents for USD, as the session reports extra usage.
export function money(minor: number, currency: string | null | undefined): string {
  try {
    const format = new Intl.NumberFormat('en', { style: 'currency', currency: currency ?? 'USD' });
    return format.format(minor / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2));
  } catch {
    // A code Intl does not know: the figure as reported, named.
    return `${minor} ${currency}`;
  }
}

function extraRow(extra: RateLimits['extra_usage']): UsageRow[] {
  if (!extra) return [];
  const { utilization, used_credits: used, monthly_limit: limit, currency } = extra;
  const spend = used === null ? null : limit === null ? `${money(used, currency)} spent, no monthly limit` : `${money(used, currency)} of ${money(limit, currency)}`;
  return [{
    key: 'extra', name: 'Extra usage', ...share(utilization),
    detail: [extra.is_enabled ? 'on' : 'off', spend].filter((part) => part !== null).join(' · '),
  }];
}

const read = (key: string, name: string, value: string, detail: string | null = null): UsageRow => ({ key, name, percentage: null, tone: null, value, detail });

function windowRows(measure: ChatMeasure, now: number): UsageRow[] {
  const { plan } = measure;
  if (plan === null) return [read('limits', 'Plan limits', 'unknown', 'the session did not answer its usage')];
  const { limits } = plan;
  if (limits === null) return [read('limits', 'Plan limits', 'none', 'the session runs on an API key or another provider')];
  const rows = [
    ...WINDOWS.flatMap(([key, name]) => windowRow(key, name, limits[key], now)),
    ...(limits.model_scoped ?? []).flatMap((each) => windowRow(`model:${each.display_name}`, `7-day ${each.display_name}`, each, now)),
    ...extraRow(limits.extra_usage),
  ];
  return rows.length > 0 ? rows : [read('limits', 'Plan limits', 'none reported')];
}

// What `dashboard budget` would answer about the 7-day figure on screen, with no file read: the
// popup's reading is the measure itself.
function budgetRow(measure: ChatMeasure, budget: Settings['budget'], now: number): UsageRow {
  const { sevenDay } = measure;
  const today = todaysCap(budget, timeOf(sevenDay?.resetsAt ?? undefined), now);
  if ('missing' in today) {
    const why = { limit: 'no limit set', cap: 'no weekly cap set', reset: 'a pace, with no 7-day reset to count its days from' }[today.missing];
    // Only no limit lets a loop run on; no cap or no reset makes the command exit 2, unable to say.
    return read('budget', 'Budget', today.missing === 'limit' ? 'none' : 'unknown', why);
  }
  if (sevenDay === null) return read('budget', 'Budget', 'unknown', `${today.named}, and no 7-day figure to hold it to`);
  return read('budget', 'Budget', isOverCap(sevenDay.percentage, today.cap) ? 'over' : 'under', `${sevenDay.percentage}% used, ${today.named}`);
}

function planRows(measure: ChatMeasure, budget: Settings['budget'], now: number): UsageRow[] {
  const subscription = measure.plan?.subscription;
  return [
    ...(subscription ? [read('plan', 'Plan', capital(subscription))] : []),
    budgetRow(measure, budget, now),
    read('measured', 'Measured', clockTime(measure.at) ?? '', relativeAge(measure.at, now)),
  ];
}

// Each project's tokens today and this week, busiest first, by its folder's name. The week is since
// Monday, as far back as the app keeps its samples (usage.ts, retainFrom).
function tokenRows(usage: UsageSnapshot, now: number): UsageRow[] {
  const today = weekdayIndex(now);
  const rows = Object.entries(usage.projects)
    .filter(([, totals]) => totals.week > 0)
    .sort(([, one], [, other]) => other.week - one.week)
    .map(([path, totals]) => read(
      `tokens:${path}`, baseName(path),
      `${formatTokens(usage.days[path]?.[today] ?? 0)} today`, `${formatTokens(totals.week)} this week`,
    ));
  return rows.length > 0 ? rows : [read('tokens', 'Nothing counted', '', 'no open project has spent a token this week')];
}

export function usageSections(measure: ChatMeasure, budget: Settings['budget'], usage: UsageSnapshot, now: number): UsageSection[] {
  return [
    { title: null, rows: windowRows(measure, now) },
    { title: 'Plan', rows: planRows(measure, budget, now) },
    { title: 'Tokens the app counted', rows: tokenRows(usage, now) },
  ];
}
