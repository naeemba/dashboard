import { describe, expect, it } from 'vitest';
import { clockText, limitLine, limitResetsAt, usageLimits, WAKE_AFTER_MS } from './usage-limit';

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

describe('clockText', () => {
  it('is the time on the hour, and the day too for a reset past the next day', () => {
    expect(clockText(Date.UTC(2026, 11, 15, 16, 40), HIT, 'UTC')).toBe('16:40');
    expect(clockText(Date.UTC(2026, 11, 20, 5, 0), HIT, 'UTC')).toBe('20 Dec 05:00');
  });
});

function harness() {
  let now = HIT;
  const said: string[] = [];
  const limits = usageLimits({
    now: () => now,
    resume: (id) => said.push(`resume ${id}`),
    stopped: (id, _until, line) => said.push(`stopped ${id} ${line}`),
    cleared: (id) => said.push(`cleared ${id}`),
    log: () => undefined,
  });
  return { limits, said, at: (time: number) => { now = time; } };
}

const RESET = Date.UTC(2026, 11, 15, 13, 10);

describe('usageLimits', () => {
  it('leaves a failure that is no limit line to the API error path', () => {
    const { limits, said } = harness();
    expect(limits.failed('0:2', 'API Error: 500')).toBe(false);
    expect(limits.stateOf('0:2')).toBeNull();
    expect(limits.hold()).toBeNull();
    expect(said).toEqual([]);
  });

  it('tells once however many turns the limit ends, holds the queue, and wakes the pane past the reset', () => {
    const { limits, said, at } = harness();
    expect(limits.failed('0:2', FIVE_HOUR)).toBe(true);
    limits.working('0:2');
    expect(limits.failed('0:2', FIVE_HOUR)).toBe(true);
    expect(said).toEqual([`stopped 0:2 ${FIVE_HOUR}`]);
    expect(limits.stateOf('0:2')).toMatch(/^usage limit until \d\d:\d\d$/u);
    expect(limits.hold()).toMatch(/^Claude's usage limit is reached until /u);
    at(RESET + WAKE_AFTER_MS - 1);
    expect(limits.sweep()).toBe(false);
    expect(limits.hold()).not.toBeNull();
    at(RESET + WAKE_AFTER_MS);
    expect(limits.sweep()).toBe(true);
    expect(said.slice(1)).toEqual(['cleared 0:2', 'resume 0:2']);
    expect(limits.stateOf('0:2')).toBeNull();
    expect(limits.hold()).toBeNull();
  });

  it('calls the wake off for a pane somebody else woke past the reset', () => {
    const { limits, said, at } = harness();
    limits.failed('0:2', FIVE_HOUR);
    at(RESET + 1);
    limits.working('0:2');
    at(RESET + WAKE_AFTER_MS);
    // True for the hold lifting only: no `continue` is sent.
    expect(limits.sweep()).toBe(true);
    expect(said.slice(1)).toEqual(['cleared 0:2']);
  });

  it('keeps the queue held past a pane let go of while it waited', () => {
    const { limits, said } = harness();
    limits.failed('0:2', FIVE_HOUR);
    limits.forget('0:2');
    limits.forget('0:2');
    expect(said.slice(1)).toEqual(['cleared 0:2']);
    expect(limits.hold()).not.toBeNull();
    expect(limits.sweep()).toBe(false);
  });

  it('answers true once when the hold lifts with no pane left waiting, so the queue is drained', () => {
    const { limits, at } = harness();
    limits.failed('0:2', FIVE_HOUR);
    limits.forget('0:2');
    at(RESET + WAKE_AFTER_MS);
    expect(limits.hold()).toBeNull();
    expect(limits.sweep()).toBe(true);
    expect(limits.sweep()).toBe(false);
  });
});
