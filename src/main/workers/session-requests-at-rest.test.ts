import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STOP_SETTLE_MS } from './pane-pool';
import { project } from './session-requests-fixture';
import { sessionRequests } from './session-requests';
import { STOP_GRACE_MS } from './stop-notices';
import { PAUSE_CEILING_MS } from '../../shared/workers/done-report';

// A pane brought back by a restart whose worker was not at work: no hook of this launch has spoken of it.
const NOTHING_LEFT = { background: 0, scheduled: 0 };
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

function broughtBack(cap = 8) {
  const fake = project();
  fake.ports.pool.cap = () => ({ project: cap, total: cap });
  fake.open.push(1);
  fake.agents.add('2:1');
  fake.workers.set('2:1', '/work/api');
  const answer = sessionRequests(fake.ports);
  const list = async () => (await answer({ directory: '/work/api', args: ['list'] })).output;
  return { ...fake, answer, list };
}

describe('a worker at rest since before the restart', () => {
  it('is listed done, and its main is not told a second time', async () => {
    const { answer, list, told, marked } = broughtBack();
    answer.atRest('2:1', NOTHING_LEFT, '');
    expect(await list()).toContain('2:1\tterminal 2\tdone');
    expect(answer.workers()).toMatchObject([{ id: '2:1', status: 'done' }]);
    vi.advanceTimersByTime(STOP_GRACE_MS);
    expect([told, marked]).toEqual([[], []]);
  });

  it('is running again with its next turn, and keeps what was said of it since the restart', async () => {
    const { answer, list } = broughtBack();
    answer.atRest('2:1', NOTHING_LEFT, '');
    answer.notify('2:1', 'running');
    expect(await list()).toContain('2:1\tterminal 2\trunning');
    answer.notify('2:1', 'blocked');
    answer.atRest('2:1', NOTHING_LEFT, '');
    expect(await list()).toContain('2:1\tterminal 2\tblocked');
  });

  it('is listed paused while something it left still runs', async () => {
    const { answer, list } = broughtBack();
    answer.atRest('2:1', { background: 1, scheduled: 0 }, '');
    expect(await list()).toContain('paused, waiting on 1 background task');
  });

  it('is listed paused while a job it registered still runs', async () => {
    const { answer, list, ports } = broughtBack();
    ports.jobsWaiting = () => ['job j1 (pnpm test)'];
    answer.atRest('2:1', NOTHING_LEFT, '');
    expect(await list()).toContain('paused, waiting on 1 background task (job j1 (pnpm test))');
  });

  it('is told of at the pause ceiling, which starts again', async () => {
    const { answer, told } = broughtBack();
    answer.atRest('2:1', { background: 1, scheduled: 0 }, '');
    await vi.advanceTimersByTimeAsync(PAUSE_CEILING_MS);
    expect(told).toEqual([expect.stringContaining('has been paused for 30 minutes')]);
  });

  it('is listed done with a new conversation in its pane, and its pause is not told of', async () => {
    const { answer, list, told } = broughtBack();
    answer.atRest('2:1', { background: 1, scheduled: 0 }, '');
    answer.atRest('2:1', NOTHING_LEFT, '', true);
    expect(await list()).toContain('2:1\tterminal 2\tdone');
    await vi.advanceTimersByTimeAsync(PAUSE_CEILING_MS);
    expect(told).toEqual([]);
  });

  it('has the report it ended its turn with', async () => {
    const { answer } = broughtBack();
    answer.atRest('2:1', NOTHING_LEFT, 'It works');
    expect((await answer({ directory: '/work/api', args: ['report', '2:1'] })).output).toContain('\n\nIt works');
  });

  it('gives its slot to a start that waits', async () => {
    const { started, answer } = broughtBack(1);
    answer.pool.ready();
    await answer({ directory: '/work/api', args: ['start', 'go'] });
    expect(started).toEqual([]);
    answer.atRest('2:1', NOTHING_LEFT, '');
    await vi.advanceTimersByTimeAsync(STOP_SETTLE_MS);
    expect(started).toMatchObject([{ id: '2:2' }]);
  });
});
