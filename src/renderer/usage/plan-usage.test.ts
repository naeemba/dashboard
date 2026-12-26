import { describe, expect, it, vi } from 'vitest';
import type { ChatMeasure } from '../../shared/chat/chat-status';
import { createPlanUsage } from './plan-usage';

const measure = (at: number, sevenDay: number | null = 40): ChatMeasure => ({
  context: { percentage: 1, used: 1, size: 100 }, model: null, plan: null, at,
  fiveHour: null, sevenDay: sevenDay === null ? null : { percentage: sevenDay, resetsAt: null },
  breakdown: { categories: [], memoryFiles: [], mcpTools: [], all: { memoryFiles: [], mcpTools: [], skills: [], agents: [] } },
});

describe('createPlanUsage', () => {
  it('keeps the newest reading, whichever order two panes\' answers land in', () => {
    const usage = createPlanUsage();
    usage.measured(measure(2, 41));
    usage.measured(measure(1, 39));
    expect(usage.latest()?.sevenDay?.percentage).toBe(41);
  });

  it('keeps the account\'s figures over a session that has none', () => {
    const usage = createPlanUsage();
    usage.measured(measure(1));
    usage.measured(measure(2, null));
    expect(usage.latest()?.at).toBe(1);
  });

  it('tells each watcher of a reading and of a refresh, until it stops', () => {
    const usage = createPlanUsage();
    const changed = vi.fn();
    const stop = usage.watch(changed);
    usage.measured(measure(1));
    usage.setBusy(true);
    expect([changed.mock.calls.length, usage.isBusy()]).toEqual([2, true]);
    stop();
    usage.setBusy(false);
    expect(changed).toHaveBeenCalledTimes(2);
  });
});
