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
    const mains = ['notify', '2:1', 'running', '--prompt-source', 'user'];
    for (const [said, closed] of [[[mains, FINISHED], ['2:1']], [[mains, mains, FINISHED], []]] as const) {
      const after = await restarted(said.map((words) => [...words]), 'unheard');
      after.ports.branch = async () => 'fix-it';
      after.ports.directoryOf = () => '/work/api.worktrees/fix-it';
      await after.ask(['landed', '--branch', 'fix-it']);
      expect(after.closed).toEqual(closed);
    }
  });
});
