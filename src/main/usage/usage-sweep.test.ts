import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NO_USAGE } from '../../shared/usage/usage';
import { off } from '../../shared/testing/features-off';
import { until } from '../../shared/testing/until';
import { usageSweep } from './usage-sweep';

const count = vi.hoisted(() => vi.fn());
vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));
vi.mock('./usage-thread', () => ({ usageThread: () => count }));
count.mockResolvedValue(NO_USAGE);

describe('usageSweep placeNow', () => {
  // `ps` timed out or is missing. With no tree every claude started at a prompt has no pane, and an
  // answer of "no sessions anywhere" would be saved over the last reading that knew better.
  it('answers with no reading at all when the process tree is not there', async () => {
    const sweep = usageSweep({
      counts: { read: () => [], change: () => true },
      panePids: () => new Map([[51152, '0:1']]),
      openProjects: () => [],
      processTree: async () => null,
      publish: () => undefined,
      placed: () => undefined,
      sweepFailed: () => undefined,
    });
    expect(await sweep.placeNow()).toBeNull();
  });
});

describe('usageSweep on its clock', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  // A restart resumes each pane's conversation from where the sweep placed it, tokens counted or not.
  it('still places every session while the counting is turned off', async () => {
    const placed = vi.fn();
    const sweep = usageSweep({
      counts: { read: () => [], change: () => true },
      panePids: () => new Map(),
      openProjects: () => [],
      processTree: async () => '',
      publish: () => undefined,
      placed,
      sweepFailed: (error) => { throw error; },
    });
    off.add('usage');
    sweep.start();
    await vi.advanceTimersByTimeAsync(3_000);
    await until(() => placed.mock.calls.length === 1);
    expect(count).not.toHaveBeenCalled();
    off.clear();
    await vi.advanceTimersByTimeAsync(30_000);
    await until(() => count.mock.calls.length === 1);
  });

  it('takes the figures down once the counting is turned off', async () => {
    count.mockResolvedValue({ ...NO_USAGE, days: { '2026-12-25': {} } });
    const publish = vi.fn();
    const sweep = usageSweep({
      counts: { read: () => [], change: () => true }, panePids: () => new Map(), openProjects: () => [], processTree: async () => '',
      publish, placed: () => undefined, sweepFailed: (error) => { throw error; },
    });
    sweep.start();
    await vi.advanceTimersByTimeAsync(3_000);
    await until(() => publish.mock.calls.length === 1);
    off.add('usage');
    await vi.advanceTimersByTimeAsync(30_000);
    await until(() => publish.mock.calls.length === 2);
    expect(publish).toHaveBeenLastCalledWith(NO_USAGE);
  });
});
