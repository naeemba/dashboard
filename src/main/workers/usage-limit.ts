import { isRecord } from '../../shared/app/is-record';
import { parsedJson } from '../app/parsed-json';
import { clockTime } from '../../shared/chat/chat-status';

// A turn that stopped on the account's usage limit, a state of its own (workers-decision-25): the
// pane reads `usage limit until 4:40pm` rather than running or stalled, its main is told once, the
// queue starts nothing until the reset, and the pane is sent `continue` then. On 2026-12-15 review
// loops and workers hit the 5-hour limit, each retry failed at once, one stopped with 22 files
// half-edited, and main restarted them by hand.
//
// The signal is the StopFailure hook (turn-failures.ts's door), whose error is `rate_limit` for the
// usage limit and for a server limiting requests alike: only the CLI's own limit line tells them
// apart, so the line is what is read, and only for a `rate_limit`.

// The line Claude Code ends such a turn with, as transcripts hold it:
// `You've hit your 5-hour limit · resets 4:40pm (Asia/Tehran)`,
// `You've hit your weekly limit · resets Oct 5 at 8:30am (Asia/Tehran)`. The whole message, so a worker
// that only talks about the limit is never taken for one stopped on it.
const LIMIT_LINE = /^You['’]ve hit your (?:.+? )?limit [·∙•] resets (.+?)(?: \(([^()]+)\))?$/u;
const WHEN = /^(?:([A-Z][a-z]{2}) (\d{1,2})(?:,| at) )?(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/iu;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
// The longest window the API limits by. No reading holds a pane or the queue past it, so a reset read
// wrong (a stale line rolled a day or a year ahead) costs a week at worst, never a restart.
const WEEK_MS = 7 * DAY_MS;
// How far behind now a reset may read and still be this one, and how old a transcript's entry may be
// and still be this failure's: the line is minutes old at most when read.
const SLACK_MS = 10 * MINUTE_MS;
// The wait past the reset before the pane is sent `continue`: a clock a little ahead of the API's
// would wake it into the same limit. The queue is let go a minute after that, by when a pane woken too
// early has failed again and holds it once more.
export const WAKE_AFTER_MS = MINUTE_MS;
const LET_GO_AFTER_MS = 2 * WAKE_AFTER_MS;

// The windows the whole account is limited by; any other (`seven_day_opus`) is one model's, which
// holds only the pane that hit it. Claude Code calls it `rateLimitType` (chat-notices.ts's names).
const ACCOUNT_WINDOWS = ['five_hour', 'seven_day', 'overage'];

// What a failed turn says of the limit: the CLI's line, and from its transcript entry the reset in
// epoch milliseconds and the window, when it had one.
export type LimitRead = { line: string; resetsAt?: number; window?: string };

// The text, trimmed, when it is the CLI's limit line, else null.
export function limitLine(text: string | null | undefined): string | null {
  const line = text?.trim() ?? '';
  return LIMIT_LINE.test(line) ? line : null;
}

// The limit the last API error in a transcript's tail stopped on, null when that error is another, or
// is not minutes old at `now`: an older one is a past limit's, whose reset would read a day or a year
// ahead. Claude Code writes it with `error`, `timestamp` and `apiErrorParams.rate_limit_info`, whose
// `resetsAt` is epoch seconds and `rateLimitType` the window.
export function limitInTranscript(tail: string, now: number): LimitRead | null {
  const entry = parsedJson(tail.split('\n').findLast((each) => each.includes('"isApiErrorMessage":true')) ?? '');
  if (!isRecord(entry) || entry.error !== 'rate_limit' || typeof entry.timestamp !== 'string') return null;
  // Negated, so a timestamp that does not parse (NaN) reads as stale, never as fresh.
  if (!(Math.abs(now - Date.parse(entry.timestamp)) <= SLACK_MS)) return null;
  const content: unknown = isRecord(entry.message) ? entry.message.content : undefined;
  const first: unknown = Array.isArray(content) ? content[0] : undefined;
  const line = isRecord(first) && typeof first.text === 'string' ? limitLine(first.text) : null;
  if (line === null) return null;
  const info: unknown = isRecord(entry.apiErrorParams) ? entry.apiErrorParams.rate_limit_info : undefined;
  const { resetsAt, rateLimitType } = isRecord(info) ? info : {};
  return {
    line,
    ...(typeof resetsAt === 'number' && { resetsAt: resetsAt * 1000 }),
    ...(typeof rateLimitType === 'string' && { window: rateLimitType }),
  };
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
// machine's when it names none), or null for a line that is no limit line or a zone Intl lacks. Read
// only when the transcript entry carries no `resetsAt`.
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

// The reset as the person reads it on this machine, the way a Claude screen says it (clockTime):
// `4:40pm`, with the day too when it is not within the next day (a weekly limit's).
export function clockText(at: number, now: number): string {
  const time = clockTime(at) ?? '';
  if (at - now < DAY_MS - SLACK_MS) return time;
  return `${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${time}`;
}

// The pane's state while it waits, as `pane list`, `pane status`, Alt+W and its bar say it.
const limitState = (until: string): string => `usage limit until ${until}`;

// The queue's reason to start nothing (pane-pool.ts's `all`), which `pane queue` prints as `held: …`.
const LIMIT_HOLD = "Claude's usage limit is reached";
export const limitHoldText = (until: string): string => `${LIMIT_HOLD} until ${until}`;
// Whether the budget gate's reason is the limit's rather than the usage cap's (budget-hold.ts).
export const isLimitHold = (reason: string): boolean => reason.startsWith(LIMIT_HOLD);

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
  // The pane's first stop on this limit: its main told.
  stopped(id: string, until: string, line: string): void;
  // The pane's state for its bar, at every stop (a later reset moves it) and null once it is off the
  // limit: at work again, finished, or gone.
  marked(id: string, state: string | null): void;
  log(id: string, message: string): void;
  now?(): number;
};

export type UsageLimits = {
  // A turn of the pane failed on this limit: true when it is one the app can read, which the pane now
  // waits out; false leaves the failure to turn-failures.ts. A turn that was not the pane's work (the
  // app's own question) holds the queue alone: the pane is not marked, its main not told, nothing woken.
  failed(id: string, read: LimitRead, paneWaits?: boolean): boolean;
  // The pane began a turn: somebody woke it (the app's `continue`, the CLI's own wait, a prompt typed,
  // a task's notice), so no `continue` is typed into it while it works. It stays on the limit's
  // books until that turn ends: well (forget), or on the limit again (failed).
  working(id: string): void;
  // The pane's turn ended well, or the pane is no longer that worker's: nothing is waited out for it.
  forget(id: string): void;
  // The pane's state while it waits, else null.
  stateOf(id: string): string | null;
  // Every waiting pane's state, for a bar drawn again (a reload, a pane rebuilt).
  states(): Record<string, string>;
  // Why the queue starts nothing, until the latest account-wide reset heard of has passed, else null.
  // The account's, so it outlasts a pane released while it waited.
  hold(): string | null;
  // The same hold in the words a waiting pane's state uses, `usage limit until 4:40pm`, else null.
  holding(): string | null;
  // Each idle pane whose reset has passed sent `continue`. True when one was, or when the hold has just
  // lifted: the queue is drained then even when the pane that set it is gone.
  sweep(): boolean;
};

// A pane's wait: its reset, how many times it was woken into the limit since it began, and whether a
// turn of it is under way.
type Wait = { resetsAt: number; wakes: number; working: boolean };

export function usageLimits(ports: UsageLimitPorts): UsageLimits {
  const now = ports.now ?? Date.now;
  const panes = new Map<string, Wait>();
  let holdUntil = 0;
  const until = (resetsAt: number) => clockText(resetsAt, now());
  const holds = () => now() < holdUntil + LET_GO_AFTER_MS;
  const stateOf = (id: string): string | null => {
    const wait = panes.get(id);
    return wait === undefined || wait.working ? null : limitState(until(wait.resetsAt));
  };
  // Only a limit on the whole account holds the queue.
  const holdFor = (read: LimitRead, resetsAt: number): void => {
    if (read.window === undefined || ACCOUNT_WINDOWS.includes(read.window)) holdUntil = Math.max(holdUntil, resetsAt);
  };
  const working = (id: string): void => {
    const wait = panes.get(id);
    if (wait === undefined || wait.working) return;
    wait.working = true;
    ports.marked(id, null);
  };
  return {
    failed(id, read, paneWaits = true) {
      const line = limitLine(read.line);
      const readAt = line === null ? null : read.resetsAt ?? limitResetsAt(line, now());
      if (line === null || readAt === null) return false;
      if (!paneWaits) {
        const resetsAt = Math.min(Math.max(readAt, now()), now() + WEEK_MS);
        holdFor(read, resetsAt);
        ports.log(id, `the app's own question ended on the usage limit ("${line}"): the queue held until ${until(resetsAt)}`);
        return true;
      }
      const prior = panes.get(id);
      const wakes = prior?.wakes ?? 0;
      // A pane woken and stopped again at once was woken early (a clock ahead of the API's, an hour
      // read twice on a fall-back night): each such wake waits twice as long as the last.
      const resetsAt = Math.min(Math.max(readAt, now() + WAKE_AFTER_MS * (2 ** wakes - 1)), now() + WEEK_MS);
      panes.set(id, { resetsAt, wakes, working: false });
      holdFor(read, resetsAt);
      ports.log(id, `turn ended on the usage limit ("${line}"): \`continue\` at ${until(resetsAt + WAKE_AFTER_MS)}`);
      ports.marked(id, limitState(until(resetsAt)));
      if (prior === undefined) ports.stopped(id, until(resetsAt), line);
      return true;
    },
    working,
    forget(id) {
      const wait = panes.get(id);
      if (wait === undefined) return;
      panes.delete(id);
      if (!wait.working) ports.marked(id, null);
    },
    stateOf,
    states: () => Object.fromEntries([...panes.keys()].flatMap((id) => {
      const state = stateOf(id);
      return state === null ? [] : [[id, state]];
    })),
    hold: () => (holds() ? limitHoldText(until(holdUntil)) : null),
    holding: () => (holds() ? limitState(until(holdUntil)) : null),
    sweep() {
      const due = [...panes].filter(([, wait]) => !wait.working && now() >= wait.resetsAt + WAKE_AFTER_MS);
      for (const [id, wait] of due) {
        wait.wakes += 1;
        // Working from here: the `continue` starts its turn.
        working(id);
        ports.log(id, 'the usage limit has reset: sent `continue`');
        ports.resume(id);
      }
      const lifted = holdUntil > 0 && now() >= holdUntil + LET_GO_AFTER_MS;
      if (lifted) holdUntil = 0;
      return due.length > 0 || lifted;
    },
  };
}
