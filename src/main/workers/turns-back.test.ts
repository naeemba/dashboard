import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STOP_GRACE_MS } from './stop-notices';
import { keptInMemory } from '../testing/kept-state';
import { project } from './session-requests-fixture';
import type { TurnBack } from './turns-back';

// What `pane list` says of a worker once the app has quit and started again, on what the run before kept.
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

const PAUSED = ['notify', '2:1', 'done', '--background', '1', '--scheduled', '0'];
const FINISHED = ['notify', '2:1', 'done', '--background', '0', '--scheduled', '0'];
// A prompt with no line asking for a report: the first a pane gets is main's, any later one the person's.
const PROMPT = ['notify', '2:1', 'running', '--prompt-source', 'user'];
const FAILED = ['failed', '2:1', '--project', '/work/api', '--error', 'server_error'];
const MINUTE = 60_000;

function run(kept: ReturnType<typeof keptInMemory>, hooksLeft: string[] | null = null, at = Date.now()) {
  const fake = project({ hooksLeft: () => new Map(hooksLeft === null ? [] : [[1, { args: hooksLeft, at }]]) }, kept);
  fake.open.push(1);
  fake.agents.add('2:1');
  fake.workers.set('2:1', '/work/api');
  const list = async () => (await fake.ask(['list'])).output.split('\n').find((line) => line.startsWith('2:1'))?.split('\t')[2];
  return { ...fake, list };
}

async function restarted(said: string[][], turn: TurnBack, hooksLeft: string[] | null = null, at?: number) {
  const kept = keptInMemory();
  const before = run(kept);
  for (const words of said) await before.ask(words);
  const after = run(kept, hooksLeft, at);
  after.answer.cameBack(2, '/work/api', [{ index: 1, turn }]);
  return after;
}

describe('a worker brought back by a restart', () => {
  it.each<[string, string[][], TurnBack, string]>([
    ['a kept terminal that had finished', [FINISHED], 'unheard', 'done'],
    ['a kept terminal that had paused', [PAUSED], 'unheard', 'paused, waiting on 1 background task'],
    ['a kept terminal waiting on a permission', [['notify', '2:1', 'blocked']], 'unheard', 'blocked'],
    ['a kept terminal in the middle of a turn', [FINISHED, ['notify', '2:1', 'running']], 'unheard', 'running'],
    ['a kept screen that had finished', [FINISHED], 'over', 'done'],
    ['a kept screen that had paused', [PAUSED], 'over', 'paused, waiting on 1 background task'],
    ['a kept screen in the middle of a turn', [], 'going', 'running'],
    ['a kept screen woken by what it had paused on', [PAUSED], 'going', 'running'],
    ['a Claude whose session ended with the app', [PAUSED], 'lost', 'done'],
    ['a Claude cut off in the middle of its turn', [], 'lost', 'done'],
  ])('lists %s as it is', async (_what, said, turn, listed) => {
    const { list, told } = await restarted(said, turn);
    expect(await list()).toBe(listed);
    // Its main heard of the stop in the run before.
    await vi.advanceTimersByTimeAsync(STOP_GRACE_MS);
    expect(told).toEqual([]);
  });

  it('counts a job it registered once, not once more for each restart', async () => {
    const kept = keptInMemory();
    const before = run(kept);
    before.ports.jobsWaiting = () => ['job j1 (pnpm test)'];
    await before.ask(FINISHED);
    const after = run(kept);
    after.ports.jobsWaiting = before.ports.jobsWaiting;
    after.answer.cameBack(2, '/work/api', [{ index: 1, turn: 'unheard' }]);
    expect(await after.list()).toBe('paused, waiting on 1 background task (job j1 (pnpm test))');
  });

  // A computer that restarted ends both hosts, and a review it cut off is started again in another pane.
  it('leaves a review cut off by it done in its pane, and one started in its place at work, in a pane that had finished too', async () => {
    const after = await restarted([], 'lost');
    after.open.push(2);
    after.agents.add('2:2');
    const state = async (id: string) => (await after.ask(['list'])).output.split('\n').find((line) => line.startsWith(id))?.split('\t')[2];
    expect([await state('2:1'), await state('2:2')]).toEqual(['done', 'running']);
    // pane.dispatch puts the next agent in a pane without `pane run`, and forgets the one before.
    after.answer.forget('2:1');
    expect(await state('2:1')).toBe('running');
  });

  it('is told of when it finished while the app was away', async () => {
    const { list, told } = await restarted([], 'unheard', [...FINISHED, '--last-message', 'It works']);
    expect(await list()).toBe('done');
    await vi.advanceTimersByTimeAsync(STOP_GRACE_MS);
    expect(told).toEqual([expect.stringContaining('It works')]);
  });

  it('is at work when what it had paused on woke it while the app was away', async () => {
    const { list } = await restarted([PAUSED], 'unheard', ['notify', '2:1', 'running']);
    expect(await list()).toBe('running');
  });

  it('is what the app heard last when a hook was left before that', async () => {
    const { list } = await restarted([FINISHED], 'unheard', ['notify', '2:1', 'running'], Date.now() - 1);
    expect(await list()).toBe('done');
  });

  it('is left open by `pane landed` when its last turn was the person\'s, and closed when it was main\'s', async () => {
    for (const [said, turn, left, closed] of [
      [[PROMPT, FINISHED], 'unheard', null, ['2:1']],
      [[PROMPT, PROMPT, FINISHED], 'unheard', null, []],
      // Cut off by the restart, or ended while the app was away.
      [[PROMPT, FINISHED, PROMPT], 'lost', null, []],
      [[PROMPT, FINISHED, PROMPT], 'unheard', FINISHED, []],
      [[PROMPT], 'lost', null, ['2:1']],
    ] as [string[][], TurnBack, string[] | null, string[]][]) {
      const after = await restarted(said, turn, left);
      after.ports.branch = async () => 'fix-it';
      after.ports.directoryOf = () => '/work/api.worktrees/fix-it';
      await after.ask(['landed', '--branch', 'fix-it']);
      expect(after.closed).toEqual(closed);
      await vi.advanceTimersByTimeAsync(STOP_GRACE_MS);
      if (closed.length === 0) expect(after.told).toEqual([]);
    }
  });

  it('is still on the person\'s turn after a second restart in the middle of it', async () => {
    const kept = keptInMemory();
    const before = run(kept);
    for (const words of [PROMPT, FINISHED, PROMPT]) await before.ask(words);
    for (const turn of ['going', 'unheard'] as const) run(kept).answer.cameBack(2, '/work/api', [{ index: 1, turn }]);
    expect(kept.read()).toMatchObject([{ index: 1, state: 'running', byUser: true }]);
  });

  it('is sent `continue` when its turn failed while the app was away', async () => {
    const terminal = await restarted([PROMPT], 'unheard', FAILED);
    expect(await terminal.list()).toBe('running');
    await vi.advanceTimersByTimeAsync(MINUTE);
    expect(terminal.typed).toEqual([expect.stringContaining('continue')]);

    const screen = await restarted([PROMPT], 'over', FAILED);
    expect(await screen.list()).toBe('running');
    // What the screen host held: the hooks of the turn, then its end.
    screen.answer.notify('2:1', 'running');
    screen.answer.turnOver('2:1');
    screen.answer.turnOver('2:1');
    await vi.advanceTimersByTimeAsync(MINUTE);
    expect(screen.typed).toEqual([expect.stringContaining('continue')]);
  });

  // What the host replays of a screen whose first turn paused and whose second, woken by it, failed. A
  // turn's end is heard a step after the hooks that came with it.
  it.each<[string, string[], number]>([
    ['between the two turns', ['running', 'paused', 'over', 'running', 'over'], 1],
    ['after them both', ['running', 'paused', 'running', 'over', 'over'], 1],
    ['inside the failed one', ['running', 'paused', 'running', 'over', 'running', 'over'], 2],
  ])('is sent `continue` for a turn that failed after one that ended, when the replay splits %s', async (_where, replayed, minutes) => {
    const { answer, list, typed } = await restarted([PROMPT], 'over', FAILED);
    for (const step of replayed) {
      if (step === 'over') answer.turnOver('2:1');
      else if (step === 'paused') answer.notify('2:1', 'done', { background: 1, scheduled: 0 });
      else answer.notify('2:1', 'running');
    }
    expect(await list()).toBe('running');
    await vi.advanceTimersByTimeAsync(minutes * MINUTE);
    expect(typed).toEqual([expect.stringContaining('continue')]);
  });

  it('is sent no `continue` for a later turn you stop, in its screen or in the pane given to another worker', async () => {
    const prompted = await restarted([PROMPT], 'over', FAILED);
    prompted.answer.notify('2:1', 'running', undefined, { promptSource: 'sdk' });
    const replaced = await restarted([PROMPT], 'over', FAILED);
    replaced.answer.forget('2:1');
    for (const { answer, typed } of [prompted, replaced]) {
      answer.turnOver('2:1');
      await vi.advanceTimersByTimeAsync(MINUTE);
      expect(typed).toEqual([]);
    }
  });

  it('is done, a screen whose failed turn was followed by one that finished', async () => {
    const { answer, list, typed } = await restarted([PROMPT], 'over', FAILED);
    answer.notify('2:1', 'done', { background: 0, scheduled: 0 });
    answer.turnOver('2:1');
    await vi.advanceTimersByTimeAsync(MINUTE);
    expect([await list(), typed]).toEqual(['done', []]);
    const older = await restarted([PROMPT, FINISHED], 'over', FAILED, Date.now() - 1);
    expect(await older.list()).toBe('done');
  });

  // The failed turn's end is heard after the last `running` hook of the turn that followed it.
  it.each([['finished', 0, 'done'], ['paused', 1, 'paused, waiting on 1 background task']])('is sent no `continue` when the replay splits inside a later turn that %s', async (_how, background, listed) => {
    const { answer, list, typed } = await restarted([PROMPT], 'over', FAILED);
    answer.notify('2:1', 'running');
    answer.notify('2:1', 'running');
    answer.turnOver('2:1');
    answer.notify('2:1', 'done', { background, scheduled: 0 });
    answer.turnOver('2:1');
    await vi.advanceTimersByTimeAsync(MINUTE);
    expect([await list(), typed]).toEqual([listed, []]);
  });

  it('is sent `continue` at once for a usage limit that reset while the app was away', async () => {
    vi.setSystemTime(Date.UTC(2026, 11, 15, 16, 30));
    const line = "You've hit your 5-hour limit · resets 4:40pm (Asia/Tehran)";
    const { answer, typed } = await restarted([PROMPT], 'unheard', [...FAILED.slice(0, 5), 'rate_limit', '--limit', line, '--resets', String(Date.UTC(2026, 11, 15, 13, 10))]);
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    answer.tellStalls();
    expect(typed).toHaveLength(1);
    expect(answer.limitHold()).toBeNull();
  });

  it('drops what a hook left before one the app hears, and not for a pane that is not open', async () => {
    const heard: string[] = [];
    const fake = run(keptInMemory());
    fake.ports.hookHeard = (id) => { heard.push(id); };
    for (const words of [['notify', '2:1', 'running'], FAILED, ['notify', '2:7', 'running'], ['list']]) await fake.ask(words);
    expect(heard).toEqual(['2:1', '2:1']);
  });
});
