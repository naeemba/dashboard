// How long ago a timestamp was, in words: "3 days ago", "yesterday", "just now". Intl does the
// wording, the plural and the language, so this only picks the unit and the sign.
//
// Months are 30 days and years are 365. Nothing here is a calendar calculation: the answer is read at
// a glance to tell this morning's card from last March's, and being a day out in November costs
// nothing.
const UNITS: readonly (readonly [Intl.RelativeTimeFormatUnit, number])[] = [
  ['year', 365 * 24 * 60 * 60 * 1000],
  ['month', 30 * 24 * 60 * 60 * 1000],
  ['day', 24 * 60 * 60 * 1000],
  ['hour', 60 * 60 * 1000],
  ['minute', 60 * 1000],
];

// null when the text is not a date. A card's timestamps are whatever was in the file, and
// a person can edit the file by hand, so `"createdAt": "last tuesday"` has to say nothing
// rather than draw "Invalid Date" on the card.
// A number is taken as it is: what a pane last printed is timed by the clock in this process, never
// written down and never read back, so there is nothing to parse and nothing that can fail to.
// Built once. Constructing one of these negotiates the locale, which is far dearer than formatting
// with it, and the board redraws every card on every keystroke.
const FORMAT = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

// A stored timestamp in milliseconds, or undefined when it is missing or not a date. The one reading of
// a card's ISO strings, so an age on screen and an order by age cannot disagree about what is a date.
export function timeOf(text: string | undefined): number | undefined {
  const time = text === undefined ? NaN : Date.parse(text);
  return Number.isNaN(time) ? undefined : time;
}

export function relativeAge(when: string | number, now: number = Date.now()): string | null {
  const then = typeof when === 'number' ? when : timeOf(when);
  if (then === undefined) return null;
  const elapsed = now - then;
  for (const [unit, size] of UNITS) {
    // Truncated, not rounded: at 1.9 days the card was edited yesterday, and rounding would say two
    // days ago about a day that has not finished happening.
    if (Math.abs(elapsed) >= size) return FORMAT.format(-Math.trunc(elapsed / size), unit);
  }
  return 'just now';
}

// How long a run took, as `4m12s`: a job's wait or run (docs/jobs), in main's notices and the manager's
// queues screen alike.
export function duration(milliseconds: number): string {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes === 0 ? `${seconds}s` : `${minutes}m${String(seconds % 60).padStart(2, '0')}s`;
}

// An age as `40m`, `3h` or `2d`, for a one-row display where "40 minutes ago" would crowd it.
export function shortAge(milliseconds: number): string {
  const minutes = Math.floor(milliseconds / 60_000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return hours < 48 ? `${hours}h` : `${Math.floor(hours / 24)}d`;
}

// A stamp on the machine's own clock, to the second; the text as it was when it is no time.
export function localTime(time: string): string {
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? time : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
}
