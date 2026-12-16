import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readyRequests, project } from './session-requests-fixture';
import { LIMIT_RESUME_TEXT } from './usage-limit';

// usage-limit.test.ts holds the reading and the schedule, session-cli.test.ts the hook's words; this is
// where they reach: the pane's state and bar, its main, the queue and the `continue`.
const LINE = "You've hit your 5-hour limit · resets 4:40pm (Asia/Tehran)";
// 16:13 in Tehran; the reset is 13:10 UTC, the wake a minute after it.
const HIT = Date.UTC(2026, 11, 15, 12, 43, 42);
const WAKE = Date.UTC(2026, 11, 15, 13, 11);
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(HIT); });
afterEach(() => { vi.useRealTimers(); });

const failure = (id: string, limit?: string) => ({
  directory: '/work/api', args: ['failed', id, '--project', '/work/api', '--error', 'rate_limit', ...(limit === undefined ? [] : ['--limit', limit])],
});

async function worker(overrides: Parameters<typeof project>[0] = {}) {
  const fake = project(overrides);
  const answer = readyRequests(fake.ports);
  await answer({ directory: '/work/api', args: ['claim'] });
  await answer({ directory: '/work/api', args: ['run', '2:1', 'run the tests'] });
  return { ...fake, answer, failed: (id: string, limit?: string) => answer(failure(id, limit)) };
}

const state = async (answer: Awaited<ReturnType<typeof worker>>['answer']) => (await answer({ directory: '/work/api', args: ['list'] })).output;
const UNTIL = /usage limit until \d{1,2}:\d\d[ap]m/u;

describe('a turn that ends on the usage limit', () => {
  it('reads as the limit, tells main once with nothing to answer, and wakes the worker past the reset', async () => {
    const { answer, failed, told, marked, typed, interrupted } = await worker();
    await failed('2:1', LINE);
    answer.notify('2:1', 'running');
    await failed('2:1', LINE);
    expect(await state(answer)).toMatch(new RegExp(`2:1\t[^\n]*${UNTIL.source}`, 'u'));
    // The bar is marked again at every stop, and cleared while a turn of it works.
    expect(marked.filter((each) => UNTIL.test(each))).toHaveLength(2);
    expect(marked).toContain('2:1 off the limit');
    expect(told.filter((each) => each.includes('stopped on the usage limit'))).toHaveLength(1);
    expect(answer.workers().find((each) => each.id === '2:1')).toMatchObject({ status: 'limited', detail: expect.stringMatching(UNTIL) });
    expect(answer.limits()).toEqual({ '2:1': expect.stringMatching(UNTIL) });
    // 13:04, past the stall's 20 minutes and the watchdog's 15, short of the reset.
    // A minute at a time, as main's sweep looks: a longer gap reads as the machine asleep (stall.ts).
    for (let minute = 0; minute < 21; minute++) {
      await vi.advanceTimersByTimeAsync(60_000);
      answer.tellStalls();
    }
    expect(typed).toEqual([]);
    expect(interrupted).toEqual([]);
    expect(told.filter((each) => /stall|silent/iu.test(each))).toEqual([]);
    vi.setSystemTime(WAKE);
    answer.tellStalls();
    expect(typed).toEqual([`2:1 ${LIMIT_RESUME_TEXT}`]);
    expect(await state(answer)).not.toMatch(/usage limit/u);
  });

  it('holds the queue until the reset, naming it', async () => {
    const { answer, failed } = await worker();
    await failed('2:1', LINE);
    expect((await answer({ directory: '/work/api', args: ['queue'] })).output).toBe('nothing queued');
    expect(answer.pool.entries().held).toBeNull();
    const started = await answer({ directory: '/work/api', args: ['start', 'write the docs'] });
    expect(started.output).toMatch(/^queued q\d+, 1st: Claude's usage limit is reached until \d{1,2}:\d\d[ap]m/u);
  });

  it('starts the queued work once the hold lifts, though the pane that hit the limit is gone', async () => {
    const { answer, failed, started } = await worker();
    await failed('2:1', LINE);
    await answer({ directory: '/work/api', args: ['release', '2:1'] });
    expect((await answer({ directory: '/work/api', args: ['start', 'write the docs'] })).output).toMatch(/^queued q\d+, 1st: Claude's usage limit/u);
    const before = started.length;
    vi.setSystemTime(WAKE + 60_000);
    answer.tellStalls();
    await vi.advanceTimersByTimeAsync(0);
    expect(started.length).toBe(before + 1);
    expect(started.at(-1)?.prompt).toContain('write the docs');
  });

  it('forgets a pane whose turn then ends well, typing it no `continue`', async () => {
    const { answer, failed, typed } = await worker();
    await failed('2:1', LINE);
    answer.notify('2:1', 'running');
    answer.notify('2:1', 'done', { background: 0, scheduled: 0 });
    expect(await state(answer)).not.toMatch(/usage limit/u);
    vi.setSystemTime(WAKE);
    answer.tellStalls();
    expect(typed).toEqual([]);
  });

  it('holds the queue for a limit hit on the app\'s own question, leaving the pane, its main and its `continue` alone', async () => {
    const { answer, failed, typed, prompted, told, marked } = await worker();
    answer.notify('2:1', 'running', undefined, { appAsks: true });
    await failed('2:1', LINE);
    expect((await answer({ directory: '/work/api', args: ['start', 'write the docs'] })).output).toMatch(/Claude's usage limit/u);
    expect(told.filter((each) => each.includes('stopped on the usage limit'))).toEqual([]);
    expect(marked.filter((each) => UNTIL.test(each))).toEqual([]);
    expect(await state(answer)).not.toMatch(/usage limit/u);
    vi.setSystemTime(WAKE);
    answer.tellStalls();
    expect([...typed, ...prompted]).toEqual([]);
  });

  it('marks main\'s own bar and tells it nothing, calls its wake off when it works again, and wakes it otherwise', async () => {
    const { answer, failed, told, marked } = await worker();
    await failed('2:0', LINE);
    expect(marked.some((each) => each.startsWith('2:0 usage limit until'))).toBe(true);
    expect(told.filter((each) => each.includes('usage limit'))).toEqual([]);
    answer.mainTurn(2, true);
    expect(marked.at(-1)).toBe('2:0 off the limit');
    vi.setSystemTime(WAKE);
    answer.tellStalls();
    expect(told.filter((each) => each.includes(LIMIT_RESUME_TEXT))).toEqual([]);
    answer.mainTurn(2, false);
    answer.mainStopped(2, true);
    await failed('2:0', LINE);
    vi.setSystemTime(WAKE + 60 * 60_000);
    answer.tellStalls();
    expect(told).toContain(`2 ${LIMIT_RESUME_TEXT}`);
  });

  it('tells no main of a pane that is not its worker', async () => {
    const fake = project();
    const answer = readyRequests(fake.ports);
    await answer({ directory: '/work/api', args: ['claim'] });
    await answer(failure('2:1', LINE));
    expect(fake.marked.some((each) => each.startsWith('2:1 usage limit until'))).toBe(true);
    expect(fake.told.filter((each) => each.includes('usage limit'))).toEqual([]);
  });

  it('leaves a rate limit with no limit line to the API error path', async () => {
    const { failed, told, typed } = await worker();
    await failed('2:1');
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(typed).toEqual([]);
    expect(told.filter((each) => each.includes('usage limit'))).toEqual([]);
  });
});
