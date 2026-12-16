import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readyRequests, project } from './session-requests-fixture';
import { hookArguments, limitInTranscript, olderNotifyArguments, parseSessionCommand } from './session-cli';
import { LIMIT_RESUME_TEXT } from './usage-limit';

// usage-limit.test.ts holds the reading and the schedule; this is where they reach: the hook's
// words, the pane's state and bar, its main, the queue and the `continue`.
const LINE = "You've hit your 5-hour limit · resets 4:40pm (Asia/Tehran)";
// 16:13 in Tehran; the reset is 13:10 UTC, the wake a minute after it.
const HIT = Date.UTC(2026, 11, 15, 12, 43, 42);
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(HIT); });
afterEach(() => { vi.useRealTimers(); });

const failure = (id: string, limit?: string) => ({
  directory: '/work/api', args: ['failed', id, '--project', '/work/api', '--error', 'rate_limit', ...(limit === undefined ? [] : ['--limit', limit])],
});

async function worker() {
  const fake = project();
  const answer = readyRequests(fake.ports);
  await answer({ directory: '/work/api', args: ['claim'] });
  await answer({ directory: '/work/api', args: ['run', '2:1', 'run the tests'] });
  return { ...fake, answer, failed: (id: string, limit?: string) => answer(failure(id, limit)) };
}

const state = async (answer: Awaited<ReturnType<typeof worker>>['answer']) => (await answer({ directory: '/work/api', args: ['list'] })).output;

describe('the StopFailure hook\'s words', () => {
  const given = ['failed', '2:1', '--project', '/work/api', '--failure-input'];

  it('carry the limit line from the input, else from the transcript\'s last API error', () => {
    expect(hookArguments(given, JSON.stringify({ error: 'rate_limit', last_assistant_message: LINE })).slice(6)).toEqual(['--limit', LINE]);
    const entry = JSON.stringify({ isApiErrorMessage: true, message: { content: [{ type: 'text', text: LINE }] } });
    const tail = (file: string) => (file === '/t.jsonl' ? `{"type":"user"}\n${entry}\n` : undefined);
    expect(hookArguments(given, JSON.stringify({ error: 'rate_limit', transcript_path: '/t.jsonl' }), tail).slice(6)).toEqual(['--limit', LINE]);
    expect(hookArguments(given, JSON.stringify({ error: 'server_error', last_assistant_message: 'API Error: 500' }))).toHaveLength(6);
  });

  it('read a transcript\'s limit only when it is the last API error', () => {
    const error = (text: string) => JSON.stringify({ isApiErrorMessage: true, message: { content: [{ type: 'text', text }] } });
    expect(limitInTranscript(`${error(LINE)}\n${error('API Error: 500')}`)).toBeNull();
    expect(limitInTranscript('not json')).toBeNull();
  });

  it('parse with the limit, and go to an older app without it', () => {
    const words = ['failed', '2:1', '--project', '/work/api', '--error', 'rate_limit', '--limit', LINE];
    expect(parseSessionCommand(words)).toEqual({ ok: true, command: { kind: 'failed', id: '2:1', project: '/work/api', error: 'rate_limit', limit: LINE } });
    expect(olderNotifyArguments(words)).toEqual(words.slice(0, 6));
    expect(parseSessionCommand([...words, 'extra']).ok).toBe(false);
  });
});

describe('a turn that ends on the usage limit', () => {
  it('reads as the limit, tells main once with nothing to answer, and wakes the worker past the reset', async () => {
    const { answer, failed, told, marked, typed, interrupted } = await worker();
    await failed('2:1', LINE);
    answer.notify('2:1', 'running');
    await failed('2:1', LINE);
    expect(await state(answer)).toMatch(/2:1\t[^\n]*usage limit until \d\d:\d\d/u);
    expect(marked.filter((each) => each.includes('usage limit'))).toHaveLength(1);
    expect(told.filter((each) => each.includes('stopped on the usage limit'))).toHaveLength(1);
    // 13:04, past the stall's 20 minutes and the watchdog's 15, short of the reset.
    // A minute at a time, as main's sweep looks: a longer gap reads as the machine asleep (stall.ts).
    for (let minute = 0; minute < 21; minute++) {
      await vi.advanceTimersByTimeAsync(60_000);
      answer.tellStalls();
    }
    expect(typed).toEqual([]);
    expect(interrupted).toEqual([]);
    expect(told.filter((each) => /stall|silent/iu.test(each))).toEqual([]);
    vi.setSystemTime(Date.UTC(2026, 11, 15, 13, 11));
    answer.tellStalls();
    expect(typed).toEqual([`2:1 ${LIMIT_RESUME_TEXT}`]);
    expect(marked).toContain('2:1 off the limit');
    expect(await state(answer)).not.toMatch(/usage limit/u);
  });

  it('holds the queue until the reset, naming it', async () => {
    const { answer, failed } = await worker();
    await failed('2:1', LINE);
    expect((await answer({ directory: '/work/api', args: ['queue'] })).output).toBe('nothing queued');
    expect(answer.pool.entries().held).toBeNull();
    const started = await answer({ directory: '/work/api', args: ['start', 'write the docs'] });
    expect(started.output).toMatch(/^queued q\d+, 1st: Claude's usage limit is reached until \d\d:\d\d/u);
  });

  it('starts the queued work at the reset when the pane that hit the limit is gone', async () => {
    const { answer, failed } = await worker();
    await failed('2:1', LINE);
    await answer({ directory: '/work/api', args: ['release', '2:1'] });
    const queue = async () => (await answer({ directory: '/work/api', args: ['queue'] })).output;
    expect((await answer({ directory: '/work/api', args: ['start', 'write the docs'] })).output).toMatch(/^queued q\d+, 1st: Claude's usage limit/u);
    vi.setSystemTime(Date.UTC(2026, 11, 15, 13, 11));
    answer.tellStalls();
    await vi.advanceTimersByTimeAsync(0);
    expect(await queue()).toBe('nothing queued');
  });

  it('leaves a rate limit with no limit line to the API error path', async () => {
    const { failed, told, typed } = await worker();
    await failed('2:1');
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(typed).toEqual([]);
    expect(told.filter((each) => each.includes('usage limit'))).toEqual([]);
  });
});
