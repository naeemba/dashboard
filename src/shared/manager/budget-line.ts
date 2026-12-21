import { todaysCap } from '../settings/budget-cap';
import type { Settings } from '../settings/settings';
import { AHEAD_ALLOWED_MS, capGap, isOverCap, parseWeeklyReading, STALE_AFTER_MS } from '../usage/weekly-reading';

// The week's figure that leads the manager's status line: the share of the 7-day usage as a bar, the
// cap `dashboard budget` holds it to as a mark on the bar, and the same verdict budget prints. Only a
// fresh reading under a cap is green: a stale one says how old it is instead, so the bar never shows a
// stopped fleet as fine.

// What main answers for the line: the reading file's text, null with no file, and the limit in force.
export type BudgetReading = { reading: string | null; budget: Settings['budget'] };

export type BudgetState = 'under' | 'over' | 'stale' | 'unknown';

// `used` fills the bar, `cap` places the mark; either is null when there is nothing to draw.
export type BudgetLine = { used: number | null; cap: number | null; state: BudgetState; text: string };

const MISSING_CAP: Record<'limit' | 'cap' | 'reset', string> = {
  limit: 'no limit set', cap: 'no weekly cap set', reset: 'a pace, with no reset time',
};

// "40m", "3h", "2d": the line is one row, and budget's "40 minutes ago" would crowd it.
export function shortAge(milliseconds: number): string {
  const minutes = Math.floor(milliseconds / 60_000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return hours < 48 ? `${hours}h` : `${Math.floor(hours / 24)}d`;
}

const NOTHING = (text: string): BudgetLine => ({ used: null, cap: null, state: 'unknown', text });

// `read` is undefined before main's first answer has landed. A reading dated further ahead than a
// clock's skew is no reading, as budget says.
export function budgetLine(read: BudgetReading | undefined, now: number): BudgetLine {
  if (read === undefined) return NOTHING('week …');
  const parsed = read.reading === null ? null : parseWeeklyReading(read.reading);
  if (parsed === null || parsed.at - now > AHEAD_ALLOWED_MS) return NOTHING('week: no reading');
  const { used } = parsed;
  const today = todaysCap(read.budget, parsed.resetsAt, now);
  const cap = 'missing' in today ? null : today.cap;
  const age = Math.max(0, now - parsed.at);
  const over = cap !== null && isOverCap(used, cap);
  const state: BudgetState = age > STALE_AFTER_MS ? 'stale' : cap === null ? 'unknown' : over ? 'over' : 'under';
  const verdict = { stale: `reading ${shortAge(age)} old`, unknown: null, over: cap === null ? null : capGap(used, cap), under: 'under' }[state];
  const named = 'missing' in today ? MISSING_CAP[today.missing] : today.named;
  return { used, cap, state, text: [`${used}% of week`, named, verdict].filter((part) => part !== null).join(' · ') };
}
