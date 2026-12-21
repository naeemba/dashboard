import type { Settings } from '../settings/settings';
import { capGap, weeklyVerdict } from '../usage/weekly-reading';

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

const words = (used: number, cap: string, verdict: string | null): string =>
  [`${used}% of week`, cap, verdict].filter((part) => part !== null).join(' · ');

const NOTHING = (text: string): BudgetLine => ({ used: null, cap: null, state: 'unknown', text });

// `read` is undefined before main's first answer has landed. A reading dated further ahead than a
// clock's skew is no reading, as budget says.
export function budgetLine(read: BudgetReading | undefined, now: number): BudgetLine {
  if (read === undefined) return NOTHING('week …');
  const verdict = read.reading === null ? null : weeklyVerdict(read.reading, read.budget, now);
  if (verdict?.kind !== 'read') return NOTHING('week: no reading');
  const { used, age, stale, today, over } = verdict;
  if ('missing' in today) {
    const state = stale ? 'stale' : 'unknown';
    return { used, cap: null, state, text: words(used, MISSING_CAP[today.missing], stale ? `reading ${shortAge(age)} old` : null) };
  }
  const state: BudgetState = stale ? 'stale' : over ? 'over' : 'under';
  const said = { stale: `reading ${shortAge(age)} old`, over: capGap(used, today.cap), under: 'under' }[state];
  return { used, cap: today.cap, state, text: words(used, today.named, said) };
}
