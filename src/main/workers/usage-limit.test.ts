import { describe, expect, it } from 'vitest';
import { clockTime } from '../../shared/chat/chat-status';
import { clockText, limitInTranscript, limitLine, limitResetsAt, usageLimits, WAKE_AFTER_MS } from './usage-limit';

// 2026-12-15 12:43:42 UTC, 16:13 in Tehran (UTC+3:30), when the 5-hour limit was hit.
const HIT = Date.UTC(2026, 11, 15, 12, 43, 42);
const FIVE_HOUR = "You've hit your 5-hour limit · resets 4:40pm (Asia/Tehran)";

describe('limitLine', () => {
  it('takes the lines Claude Code ends a limited turn with', () => {
    for (const line of [
      FIVE_HOUR,
      "You've hit your session limit · resets 12:30am (Asia/Tehran)",
      "You've hit your weekly limit · resets Oct 5 at 8:30am (Asia/Tehran)",
      "You've hit your limit · resets 4pm",
    ]) expect(limitLine(`${line}\n`)).toBe(line);
  });

  it('refuses a message that only mentions the limit, and a server limiting requests', () => {
    expect(limitLine(`The worker said: ${FIVE_HOUR}`)).toBeNull();
    expect(limitLine('Server is temporarily limiting requests (not your usage limit)')).toBeNull();
    expect(limitLine(undefined)).toBeNull();
  });
});

describe('limitResetsAt', () => {
  it('reads the time in the zone the line names', () => {
    expect(limitResetsAt(FIVE_HOUR, HIT)).toBe(Date.UTC(2026, 11, 15, 13, 10));
  });

  it('takes a time already past today as tomorrow', () => {
    expect(limitResetsAt("You've hit your session limit · resets 12:30am (Asia/Tehran)", HIT)).toBe(Date.UTC(2026, 11, 15, 21, 0));
  });

  it('keeps a reset a few minutes behind the clock as today, for a line read late', () => {
    expect(limitResetsAt(FIVE_HOUR, Date.UTC(2026, 11, 15, 13, 14))).toBe(Date.UTC(2026, 11, 15, 13, 10));
  });

  it('reads a weekly reset with its date, next year once that date has passed', () => {
    expect(limitResetsAt("You've hit your weekly limit · resets Dec 20 at 8:30am (Asia/Tehran)", HIT)).toBe(Date.UTC(2026, 11, 20, 5, 0));
    expect(limitResetsAt("You've hit your weekly limit · resets Oct 5 at 8:30am (Asia/Tehran)", HIT)).toBe(Date.UTC(2027, 9, 5, 5, 0));
  });

  it('reads a time across a daylight saving change in its own offset', () => {
    // Berlin goes to summer time on 2027-03-28 at 02:00: 9am that day is 07:00 UTC, not 08:00.
    const night = Date.UTC(2027, 2, 27, 23, 0);
    expect(limitResetsAt("You've hit your limit · resets 9am (Europe/Berlin)", night)).toBe(Date.UTC(2027, 2, 28, 7, 0));
  });

  it('answers null for a zone it cannot read or a time it cannot', () => {
    expect(limitResetsAt("You've hit your limit · resets 4pm (Mars/Olympus)", HIT)).toBeNull();
    expect(limitResetsAt("You've hit your limit · resets soon", HIT)).toBeNull();
    expect(limitResetsAt("You've hit your limit · resets Foo 5 at 4pm", HIT)).toBeNull();
  });
});

describe('limitInTranscript', () => {
  // The shape Claude Code writes, from a real transcript.
  const entry = (fields: Record<string, unknown>) => JSON.stringify({
    error: 'rate_limit', apiError: 'usage_limit_reached', isApiErrorMessage: true, timestamp: new Date(HIT - 5_000).toISOString(),
    apiErrorParams: { rate_limit_info: { status: 'rejected', resetsAt: RESET / 1000, rateLimitType: 'five_hour' } },
    message: { content: [{ type: 'text', text: FIVE_HOUR }] }, ...fields,
  });

  it('reads a fresh rate_limit entry: its line, its own reset and its window', () => {
    expect(limitInTranscript(`{"type":"user"}\n${entry({})}\n`, HIT)).toEqual({ line: FIVE_HOUR, resetsAt: RESET, window: 'five_hour' });
    expect(limitInTranscript(entry({ apiErrorParams: {} }), HIT)).toEqual({ line: FIVE_HOUR });
  });

  it('reads nothing from an old entry, another error, or a last API error that is no limit', () => {
    // Twelve days old: its reset rolled forward would hold the queue for a year.
    expect(limitInTranscript(entry({ timestamp: new Date(HIT - 12 * 24 * 3_600_000).toISOString() }), HIT)).toBeNull();
    expect(limitInTranscript(entry({ timestamp: undefined }), HIT)).toBeNull();
    expect(limitInTranscript(entry({ timestamp: 'not a date' }), HIT)).toBeNull();
    expect(limitInTranscript(entry({ error: 'server_error' }), HIT)).toBeNull();
    const other = JSON.stringify({ isApiErrorMessage: true, error: 'rate_limit', timestamp: new Date(HIT).toISOString(), message: { content: [{ type: 'text', text: 'API Error: 500' }] } });
    expect(limitInTranscript(`${entry({})}\n${other}`, HIT)).toBeNull();
    expect(limitInTranscript('not json', HIT)).toBeNull();
  });
});

describe('clockText', () => {
  it('is the time as a Claude screen says it, and the day too for a reset past the next day', () => {
    expect(clockText(RESET, HIT)).toBe(clockTime(RESET));
    expect(clockText(Date.UTC(2026, 11, 20, 5, 0), HIT)).toMatch(/^\d{1,2} Dec \d{1,2}:\d\d[ap]m$/u);
  });
});

function harness() {
  let now = HIT;
  const said: string[] = [];
  const limits = usageLimits({
    now: () => now,
    resume: (id) => said.push(`resume ${id}`),
    stopped: (id, _until, line) => said.push(`stopped ${id} ${line}`),
    marked: (id, state) => said.push(`marked ${id} ${state === null ? 'off' : 'on'}`),
    log: () => undefined,
  });
  return { limits, said, at: (time: number) => { now = time; } };
}

const RESET = Date.UTC(2026, 11, 15, 13, 10);
const LIMIT = { line: FIVE_HOUR };
const MINUTE = 60_000;

describe('usageLimits', () => {
  it('leaves a failure that is no limit line to the API error path', () => {
    const { limits, said } = harness();
    expect(limits.failed('0:2', { line: 'API Error: 500' })).toBe(false);
    expect(limits.stateOf('0:2')).toBeNull();
    expect(limits.hold()).toBeNull();
    expect(said).toEqual([]);
  });

  it('tells once, marks the bar at every stop, holds the queue, and wakes the pane past the reset', () => {
    const { limits, said, at } = harness();
    expect(limits.failed('0:2', LIMIT)).toBe(true);
    limits.working('0:2');
    expect(limits.stateOf('0:2')).toBeNull();
    expect(limits.failed('0:2', LIMIT)).toBe(true);
    expect(said).toEqual(['marked 0:2 on', `stopped 0:2 ${FIVE_HOUR}`, 'marked 0:2 off', 'marked 0:2 on']);
    expect(limits.stateOf('0:2')).toMatch(/^usage limit until \d{1,2}:\d\d[ap]m$/u);
    expect(limits.states()).toEqual({ '0:2': limits.stateOf('0:2') });
    expect(limits.hold()).toMatch(/^Claude's usage limit is reached until /u);
    expect(limits.holding()).toBe(limits.stateOf('0:2'));
    at(RESET + WAKE_AFTER_MS - 1);
    expect(limits.sweep()).toBe(false);
    at(RESET + WAKE_AFTER_MS);
    expect(limits.sweep()).toBe(true);
    expect(said.slice(4)).toEqual(['marked 0:2 off', 'resume 0:2']);
    expect(limits.stateOf('0:2')).toBeNull();
    // Held a minute past the wake, by when a pane woken early has failed again.
    expect(limits.hold()).not.toBeNull();
    at(RESET + 2 * WAKE_AFTER_MS);
    expect(limits.sweep()).toBe(true);
    expect(limits.hold()).toBeNull();
    expect(limits.holding()).toBeNull();
    expect(limits.sweep()).toBe(false);
  });

  it('types no `continue` into a pane at work, before the reset or after, and forgets it once that turn ends well', () => {
    const { limits, said, at } = harness();
    limits.failed('0:2', LIMIT);
    at(RESET - 30 * MINUTE);
    limits.working('0:2');
    at(RESET + WAKE_AFTER_MS);
    limits.sweep();
    expect(said).not.toContain('resume 0:2');
    limits.forget('0:2');
    expect(limits.states()).toEqual({});
  });

  it('backs off a pane woken into the limit again, doubling each wait and telling main nothing new', () => {
    const { limits, said, at } = harness();
    limits.failed('0:2', LIMIT);
    const wakeAt = (time: number) => {
      at(time);
      expect(limits.sweep()).toBe(true);
      expect(said.at(-1)).toBe('resume 0:2');
      expect(limits.failed('0:2', LIMIT)).toBe(true);
    };
    wakeAt(RESET + WAKE_AFTER_MS);
    at(RESET + 3 * MINUTE - 1);
    limits.sweep();
    expect(said.filter((each) => each === 'resume 0:2')).toHaveLength(1);
    wakeAt(RESET + 3 * MINUTE);
    at(RESET + 7 * MINUTE - 1);
    limits.sweep();
    expect(said.filter((each) => each === 'resume 0:2')).toHaveLength(2);
    wakeAt(RESET + 7 * MINUTE);
    expect(said.filter((each) => each.startsWith('stopped'))).toHaveLength(1);
    expect(limits.hold()).not.toBeNull();
  });

  it('takes the entry\'s own reset over the line\'s, and never waits past a week', () => {
    const { limits, at } = harness();
    limits.failed('0:2', { line: FIVE_HOUR, resetsAt: RESET + 30 * MINUTE });
    at(RESET + WAKE_AFTER_MS);
    expect(limits.sweep()).toBe(false);
    const week = 7 * 24 * 60 * MINUTE;
    limits.failed('0:3', { line: FIVE_HOUR, resetsAt: RESET + 365 * 24 * 60 * MINUTE });
    at(RESET + WAKE_AFTER_MS + week + 2 * WAKE_AFTER_MS);
    expect(limits.hold()).toBeNull();
    expect(limits.sweep()).toBe(true);
  });

  it('holds only its pane for one model\'s limit, and the queue till the latest account-wide reset', () => {
    const { limits, at } = harness();
    limits.failed('0:2', { line: FIVE_HOUR, resetsAt: RESET, window: 'seven_day_opus' });
    expect(limits.stateOf('0:2')).not.toBeNull();
    expect(limits.hold()).toBeNull();
    limits.failed('0:3', { line: FIVE_HOUR, resetsAt: RESET + 60 * MINUTE, window: 'five_hour' });
    limits.failed('0:4', { line: FIVE_HOUR, resetsAt: RESET, window: 'seven_day' });
    at(RESET + 10 * MINUTE);
    expect(limits.hold()).not.toBeNull();
  });

  it('keeps the queue held past a pane let go of while it waited, and drains it once the hold lifts', () => {
    const { limits, said, at } = harness();
    limits.failed('0:2', LIMIT);
    limits.forget('0:2');
    limits.forget('0:2');
    expect(said.slice(2)).toEqual(['marked 0:2 off']);
    expect(limits.hold()).not.toBeNull();
    expect(limits.sweep()).toBe(false);
    at(RESET + 2 * WAKE_AFTER_MS);
    expect(limits.hold()).toBeNull();
    expect(limits.sweep()).toBe(true);
    expect(limits.sweep()).toBe(false);
  });
});
