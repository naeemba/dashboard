import { timeOf } from '../app/age';
import { isRecord } from '../app/is-record';

// ~/.claude/usage-7d.json read into figures, by `dashboard budget` (budget-cli.ts) and the manager's
// status line alike, so the two cannot disagree about which reading is fresh or what is over.

// Past this a reading says nothing about now: the file is written only while some session is on
// screen, and a loop left overnight would otherwise read yesterday's figure as under the cap.
export const STALE_AFTER_MS = 30 * 60_000;

// A few minutes of skew between two writers on one machine is a reading from now. More is a clock that
// was wrong when it wrote, and would otherwise count as fresh for as long as it was ahead.
export const AHEAD_ALLOWED_MS = 5 * 60_000;

export type WeeklyReading = { used: number; at: number; resetsAt: number | undefined };

function parsedRecord(text: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(text);
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

// Null when the text is not {"usedPercentage": <number>, "at": "<ISO time>"}.
export function parseWeeklyReading(text: string): WeeklyReading | null {
  const stored = parsedRecord(text);
  const used = stored.usedPercentage;
  const at = typeof stored.at === 'string' ? timeOf(stored.at) : undefined;
  if (typeof used !== 'number' || !Number.isFinite(used) || at === undefined) return null;
  return { used, at, resetsAt: typeof stored.resetsAt === 'string' ? timeOf(stored.resetsAt) : undefined };
}

// Over is `used >= cap`, so a cap is let go of only by one above the usage, never one raised by the gap.
export const isOverCap = (used: number, cap: number): boolean => used >= cap;

export function capGap(used: number, cap: number): string {
  const gap = Number((used - cap).toFixed(1));
  return gap === 0 ? 'at the cap' : `${gap} ${gap === 1 ? 'point' : 'points'} over the cap`;
}
