import { describe, expect, it, vi } from 'vitest';
import { bind } from '../action';
import { IDLE_MS, type MainContext } from '../../chat/idle-compaction';
import { sessionCompact } from './compact';

const large: MainContext = { tokens: 200_000, cache: { at: 0, tier: '1h' } };

function compacting(now: number) {
  const compact = vi.fn();
  const bound = bind(sessionCompact, { context: (slot) => (slot === 1 ? large : undefined), busy: () => false, threshold: () => 150_000, now: () => now, compact });
  return { bound, compact };
}

describe('session.compact', () => {
  it('compacts on the timer while warm, and not before a notice then', async () => {
    const { bound, compact } = compacting(IDLE_MS);
    await expect(bound.call({ slot: 1, when: 'before-delivering' })).resolves.toEqual({ output: 'nothing to compact' });
    await expect(bound.call({ slot: 1, when: 'now' })).resolves.toEqual({ output: 'compacted' });
    expect(compact).toHaveBeenCalledWith(1, expect.stringContaining('200K tokens, idle 50 minutes'));
  });

  it('compacts a cold one before a notice, before call returns, and never on the timer', () => {
    const { bound, compact } = compacting(2 * IDLE_MS);
    void bound.call({ slot: 1, when: 'now' });
    void bound.call({ slot: 2, when: 'before-delivering' });
    expect(compact).not.toHaveBeenCalled();
    void bound.call({ slot: 1, when: 'before-delivering' });
    expect(compact).toHaveBeenCalledWith(1, expect.stringContaining('cache has gone cold'));
  });

  it('refuses a slot or moment it cannot read', async () => {
    const { bound } = compacting(IDLE_MS);
    await expect(bound.call({ slot: 'x', when: 'now' })).resolves.toHaveProperty('refused');
    await expect(bound.call({ slot: 1, when: 'later' })).resolves.toHaveProperty('refused');
  });
});
