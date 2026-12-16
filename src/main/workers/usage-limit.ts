// A turn that stopped on the account's usage limit, a state of its own (workers-decision-25): the
// pane reads `usage limit until 16:40` rather than running or stalled, its main is told once, the
// queue starts nothing until the reset, and the pane is sent `continue` then. On 2026-12-15 review
// loops and workers hit the 5-hour limit, each retry failed at once, one stopped with 22 files
// half-edited, and main restarted them by hand.
//
// The signal is the StopFailure hook (turn-failures.ts's door), whose error is `rate_limit` for the
// usage limit and for a server limiting requests alike: only the CLI's own limit line tells them
// apart, so the line is what is read, never the error type.

// The line Claude Code ends such a turn with, as transcripts hold it:
// `You've hit your 5-hour limit · resets 4:40pm (Asia/Tehran)`,
// `You've hit your weekly limit · resets Oct 5 at 8:30am (Asia/Tehran)`. The whole message, so a worker
// that only talks about the limit is never taken for one stopped on it.
const LIMIT_LINE = /^You['’]ve hit your (?:.+? )?limit [·∙•] resets (.+?)(?: \(([^()]+)\))?$/u;
const WHEN = /^(?:([A-Z][a-z]{2}) (\d{1,2})(?:,| at) )?(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/iu;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
// How far behind now a reset may read and still be this one: the line is minutes old at most when read.
const SLACK_MS = 10 * MINUTE_MS;
// The wait past the reset before the pane is sent `continue` and the queue let go: a clock a little
// ahead of the API's would wake it into the same limit.
export const WAKE_AFTER_MS = MINUTE_MS;

// The text, trimmed, when it is the CLI's limit line, else null.
export function limitLine(text: string | null | undefined): string | null {
  const line = text?.trim() ?? '';
  return LIMIT_LINE.test(line) ? line : null;
}

// The wall clock in `timeZone` at `at`, as the same digits read in UTC. Throws for a zone Intl lacks.
function wallAsUtc(at: number, timeZone: string | undefined): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((each) => each.type === type)?.value);
  return Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'));
}

// The instant a wall clock time in `timeZone` names: its offset read twice, so a time across a
// daylight saving change from the guess still lands right.
function instantOf(wall: number, timeZone: string | undefined): number {
  const offset = (at: number) => wallAsUtc(at, timeZone) - (at - (at % MINUTE_MS));
  const guess = wall - offset(wall);
  return wall - offset(guess);
}

// When the limit the line names resets, the next such time after `now` in the line's zone (the
// machine's when it names none), or null for a line that is no limit line or a zone Intl lacks.
export function limitResetsAt(line: string, now: number): number | null {
  const [, when = '', zone] = LIMIT_LINE.exec(line) ?? [];
  const parts = WHEN.exec(when);
  if (parts === null) return null;
  const [, month, day, hour, minute = '0', meridiem] = parts;
  const hours = (Number(hour) % 12) + (meridiem.toLowerCase() === 'pm' ? 12 : 0);
  const monthAt = month === undefined ? -1 : MONTHS.indexOf(month.toLowerCase());
  if (month !== undefined && monthAt === -1) return null;
  try {
    const today = new Date(wallAsUtc(now, zone));
    const year = today.getUTCFullYear();
    const wall = month === undefined
      ? Date.UTC(year, today.getUTCMonth(), today.getUTCDate(), hours, Number(minute))
      : Date.UTC(year, monthAt, Number(day), hours, Number(minute));
    const at = instantOf(wall, zone);
    if (at >= now - SLACK_MS) return at;
    const later = month === undefined ? wall + DAY_MS : Date.UTC(year + 1, monthAt, Number(day), hours, Number(minute));
    return instantOf(later, zone);
  } catch {
    return null;
  }
}

// The reset as the person reads it on this machine: `16:40`, with the day too when it is not within
// the next day (a weekly limit's).
export function clockText(at: number, now: number, timeZone?: string): string {
  const time = new Date(at).toLocaleTimeString('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  if (at - now < DAY_MS - SLACK_MS) return time;
  return `${new Date(at).toLocaleDateString('en-GB', { timeZone, day: 'numeric', month: 'short' })} ${time}`;
}

// The pane's state while it waits, as `pane list`, `pane status` and its bar say it.
export const limitState = (until: string): string => `usage limit until ${until}`;

// The queue's reason to start nothing (pane-pool.ts's `all`), which `pane queue` prints as `held: …`.
export const limitHoldText = (until: string): string => `Claude's usage limit is reached until ${until}`;

// What the app sends the pane at the reset. A review loop or any workflow the limit stopped is
// resumed from its run id, which replays the agents that finished, rather than started over.
export const LIMIT_RESUME_TEXT = 'continue: the usage limit has reset. Carry on where you stopped; a workflow the limit'
  + ' stopped, a review loop among them, is resumed from its run id (resumeFromRunId), not started again.';

// What the pane's main is told, once per stop on the limit: no report, and nothing for main to do.
export function limitText(name: string, id: string, until: string, line: string): string {
  return `${name} (${id}) stopped on the usage limit ("${line}"). The app sends it \`continue\` at ${until},`
    + ' and the queue starts nothing new until then.';
}

export type UsageLimitPorts = {
  // Sends the pane LIMIT_RESUME_TEXT, as a failed turn's `continue` goes (session-requests.ts's resumeWith).
  resume(id: string): void;
  // The pane's first stop on this limit: its bar marked, its main told.
  stopped(id: string, until: string, line: string): void;
  // The pane is off the limit: woken, at work again past the reset, finished, or gone.
  cleared(id: string): void;
  log(id: string, message: string): void;
  now?(): number;
};

export type UsageLimits = {
  // A turn of the pane failed with this message: true when it is a limit line the app can read, which
  // the pane now waits out; false leaves the failure to turn-failures.ts.
  failed(id: string, message: string): boolean;
  // The pane began a turn. Before the reset it is one more try that the limit ends again (a task's
  // notice, a prompt somebody typed), so the pane stays on it; after it, somebody else woke it first
  // (the CLI's own wait for the reset, you), so the `continue` is called off.
  working(id: string): void;
  // The pane's turn ended well, or the pane is no longer that worker's: nothing is waited out for it.
  forget(id: string): void;
  // The pane's state while it waits, else null.
  stateOf(id: string): string | null;
  // Why the queue starts nothing, until the latest reset heard of has passed, else null. The account's,
  // so it outlasts a pane released while it waited.
  hold(): string | null;
  // Each pane whose reset has passed sent `continue`. True when one was, or when the hold has just
  // lifted: the queue is drained then even when the pane that set it is gone.
  sweep(): boolean;
};

export function usageLimits(ports: UsageLimitPorts): UsageLimits {
  const now = ports.now ?? Date.now;
  // Each waiting pane's reset.
  const panes = new Map<string, number>();
  let holdUntil = 0;
  const until = (resetsAt: number) => clockText(resetsAt, now());
  const clear = (id: string): void => {
    if (panes.delete(id)) ports.cleared(id);
  };
  return {
    failed(id, message) {
      const line = limitLine(message);
      const resetsAt = line === null ? null : limitResetsAt(line, now());
      if (line === null || resetsAt === null) return false;
      const waiting = panes.has(id);
      panes.set(id, resetsAt);
      holdUntil = Math.max(holdUntil, resetsAt);
      ports.log(id, `turn ended on the usage limit ("${line}"): \`continue\` at ${until(resetsAt + WAKE_AFTER_MS)}`);
      if (!waiting) ports.stopped(id, until(resetsAt), line);
      return true;
    },
    working(id) {
      const resetsAt = panes.get(id);
      if (resetsAt !== undefined && now() >= resetsAt) clear(id);
    },
    forget: clear,
    stateOf(id) {
      const resetsAt = panes.get(id);
      return resetsAt === undefined ? null : limitState(until(resetsAt));
    },
    hold: () => (now() < holdUntil + WAKE_AFTER_MS ? limitHoldText(until(holdUntil)) : null),
    sweep() {
      const due = [...panes].filter(([, resetsAt]) => now() >= resetsAt + WAKE_AFTER_MS).map(([id]) => id);
      for (const id of due) {
        clear(id);
        ports.log(id, 'the usage limit has reset: sent `continue`');
        ports.resume(id);
      }
      const lifted = holdUntil > 0 && now() >= holdUntil + WAKE_AFTER_MS;
      if (lifted) holdUntil = 0;
      return due.length > 0 || lifted;
    },
  };
}
