import { describe, expect, it, vi } from 'vitest';
import type { ChatMeasure } from '../../shared/chat/chat-status';
import type { ChatCommand } from '../../shared/keys/actions';
import { createPlanUsage, screenToMeasure } from './plan-usage';

const measure = (at: number, sevenDay: number | null = 40): ChatMeasure => ({
  context: { percentage: 1, used: 1, size: 100 }, model: null, plan: null, at,
  fiveHour: null, sevenDay: sevenDay === null ? null : { percentage: sevenDay, resetsAt: null },
  breakdown: { categories: [], memoryFiles: [], mcpTools: [], all: { memoryFiles: [], mcpTools: [], skills: [], agents: [] } },
});

describe('createPlanUsage', () => {
  it('keeps the newest reading, whichever order two panes\' answers land in', () => {
    const usage = createPlanUsage();
    usage.reading()(measure(2, 41));
    usage.reading()(measure(1, 39));
    expect(usage.latest()?.sevenDay?.percentage).toBe(41);
  });

  it('keeps the account\'s figures over a session that has none', () => {
    const usage = createPlanUsage();
    usage.reading()(measure(1));
    usage.reading()(measure(2, null));
    expect(usage.latest()?.at).toBe(1);
  });

  it('tells each watcher of a reading and of a refresh, until it stops', () => {
    const usage = createPlanUsage();
    const changed = vi.fn();
    const stop = usage.watch(changed);
    usage.reading()(measure(1));
    usage.setBusy(true);
    expect([changed.mock.calls.length, usage.isBusy()]).toEqual([2, true]);
    stop();
    usage.setBusy(false);
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it('forgets one host\'s account for the next, whose clock may be behind, and a read still on its way', () => {
    const usage = createPlanUsage();
    usage.reading()(measure(5, 92));
    const late = usage.reading();
    usage.forget();
    expect(usage.latest()).toBeNull();
    late(measure(6, 93));
    usage.reading()(measure(1, 10));
    expect(usage.latest()?.sevenDay?.percentage).toBe(10);
  });

  it('is busy until the last of two screens\' refreshes ends', () => {
    const usage = createPlanUsage();
    usage.setBusy(true);
    usage.setBusy(true);
    usage.setBusy(false);
    expect(usage.isBusy()).toBe(true);
    usage.setBusy(false);
    expect(usage.isBusy()).toBe(false);
  });
});

describe('screenToMeasure', () => {
  type Screen = { name: string; lacks?(): ReadonlySet<ChatCommand> };
  const claude: Screen = { name: 'claude' };
  const other: Screen = { name: 'other', lacks: () => new Set<ChatCommand>() };
  const agent: Screen = { name: 'agent', lacks: () => new Set<ChatCommand>(['refresh-usage']) };

  it('takes the first screen that can measure, past another agent and a place with no screen', () => {
    expect(screenToMeasure([claude, other])).toBe(claude);
    expect(screenToMeasure([agent, null, undefined, other, claude])).toBe(other);
  });

  it('answers none when no screen can', () => {
    expect(screenToMeasure([agent, null])).toBeUndefined();
  });
});
