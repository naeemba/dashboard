import type { Settings } from './settings';

// The cap `dashboard budget` holds the 7-day usage to today (command-decision-10): the command's
// verdict (budget-cli.ts) and the Claude screen's usage popup (chat-usage.ts) both ask it, so the two
// cannot name a different cap.

const DAY_MS = 24 * 3_600_000;
const WEEK_MS = 7 * DAY_MS;

// Which day of the 7-day window `now` is in, 1 on the day of the reset that began it. Counted in local
// calendar days, not 24 hours: with a reset on Friday at 15:30, Saturday is day 2 from midnight, and
// Tuesday is day 5. `resetsAt` is when the window ends; one already past began the window now running.
export function paceDay(resetsAt: number, now: number): number {
  const start = new Date(resetsAt > now ? resetsAt - WEEK_MS : resetsAt);
  const today = new Date(now);
  const days = Math.round((Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
    - Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) / DAY_MS);
  return Math.min(7, Math.max(1, days + 1));
}

// The cap that applies now and the words naming it, or why there is none: no limit, no cap set, or a
// pace with no reset time to count its days from. Each caller words the missing one its own way.
export type TodaysCap = { cap: number; named: string } | { missing: 'limit' | 'cap' | 'reset' };

export function todaysCap(budget: Settings['budget'], resetsAt: number | undefined, now: number): TodaysCap {
  if (budget.limit === 'none') return { missing: 'limit' };
  if (budget.limit !== 'pace') {
    return budget.weeklyCap === null ? { missing: 'cap' } : { cap: budget.weeklyCap, named: `weekly cap ${budget.weeklyCap}%` };
  }
  if (resetsAt === undefined) return { missing: 'reset' };
  const day = paceDay(resetsAt, now);
  // Rounded before the comparison as well as the line, so the figures printed and the verdict agree.
  const cap = Number(Math.min(100, day * (budget.dailyShare ?? 100 / 7)).toFixed(1));
  return { cap, named: `today's cap ${cap}% (pace, day ${day} of 7 since the reset)` };
}
