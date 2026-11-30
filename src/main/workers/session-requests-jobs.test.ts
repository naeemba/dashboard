import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PAUSE_CEILING_MS } from '../../shared/workers/done-report';
import { project } from './session-requests-fixture';
import { STOP_GRACE_MS } from './stop-notices';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

// A worker that registered a job and ended its turn waits on the job, whose result is typed into it:
// its main hears nothing of the stop, however long the job waits in the queue (jobs-decision-4).
it('reads a worker\'s stop on a job it registered as a pause the job ends, with no notice to main', async () => {
  const jobs = new Map<string, string[]>([['2:1', ['job j1 (pnpm check)']]]);
  const { ask, told } = project({ jobsWaiting: (pane) => jobs.get(pane) ?? [] });
  await ask(['claim']);
  await ask(['run', '2:1', 'go']);
  await ask(['notify', '2:1', 'done'], '/anywhere');
  vi.advanceTimersByTime(PAUSE_CEILING_MS * 2);
  expect(told).toEqual([]);
  expect((await ask(['list'])).output).toContain('waiting on 1 background task (job j1 (pnpm check))');
  // Its result typed in, its next turn ends with nothing waiting: main hears that stop.
  jobs.clear();
  await ask(['notify', '2:1', 'running'], '/anywhere');
  await ask(['notify', '2:1', 'done'], '/anywhere');
  vi.advanceTimersByTime(STOP_GRACE_MS);
  expect(told).toHaveLength(1);
});
