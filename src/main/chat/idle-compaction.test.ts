import { describe, expect, it } from 'vitest';
import { contextAfter, contextOf, idleCompaction, IDLE_MS, type MainContext } from './idle-compaction';

const MINUTE = 60_000;
const large: MainContext = { tokens: 200_000, cache: { at: 0, tier: '1h' } };

describe('idleCompaction', () => {
  it('compacts a large idle main at 50 minutes while its hour-long cache is warm', () => {
    expect(idleCompaction(large, IDLE_MS - 1, false, 150_000)).toBeNull();
    expect(idleCompaction(large, IDLE_MS, false, 150_000)).toBe('now');
  });

  it('leaves a main that is busy, small, on the 5-minute cache, or with the setting at 0', () => {
    expect(idleCompaction(large, IDLE_MS, true, 150_000)).toBeNull();
    expect(idleCompaction({ ...large, tokens: 150_000 }, IDLE_MS, false, 150_000)).toBeNull();
    expect(idleCompaction({ ...large, cache: { at: 0, tier: '5m' } }, 4 * MINUTE, false, 150_000)).toBeNull();
    expect(idleCompaction(large, IDLE_MS, false, 0)).toBeNull();
    expect(idleCompaction(undefined, IDLE_MS, false, 150_000)).toBeNull();
    expect(idleCompaction({ tokens: 200_000, cache: null }, IDLE_MS, false, 150_000)).toBeNull();
  });

  it('compacts before the next notice once the cache is cold', () => {
    expect(idleCompaction(large, 60 * MINUTE, false, 150_000)).toBe('before-delivering');
    expect(idleCompaction({ ...large, cache: { at: 0, tier: '5m' } }, 5 * MINUTE, false, 150_000)).toBe('before-delivering');
  });
});

describe('contextAfter', () => {
  const reply = (usage: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ type: 'assistant', message: { usage }, parent_tool_use_id: null, ...extra });

  it('reads a reply\'s context as everything it read, and its cache use', () => {
    const usage = { input_tokens: 2, cache_creation_input_tokens: 1_000, cache_read_input_tokens: 140_000, output_tokens: 700, cache_creation: { ephemeral_1h_input_tokens: 1_000 } };
    expect(contextAfter(reply(usage), 5, undefined)).toEqual({ tokens: 141_002, cache: { at: 5, tier: '1h' } });
  });

  it('skips a subagent\'s reply and a message with no usage', () => {
    expect(contextAfter(reply({ input_tokens: 9 }, { parent_tool_use_id: 'tool-1' }), 5, large)).toBe(large);
    expect(contextAfter({ type: 'user', message: {} }, 5, large)).toBe(large);
  });

  it('takes a compaction\'s size after, or none known, and keeps the cache use', () => {
    const boundary = (metadata: Record<string, unknown>) => ({ type: 'system', subtype: 'compact_boundary', compact_metadata: metadata });
    expect(contextAfter(boundary({ pre_tokens: 200_000, post_tokens: 30_000 }), 5, large)).toEqual({ tokens: 30_000, cache: large.cache });
    expect(contextAfter(boundary({ pre_tokens: 200_000 }), 5, undefined)).toEqual({ tokens: 0, cache: null });
  });
});

describe('contextOf', () => {
  it('folds a saved conversation by its messages\' times, skipping one with none', () => {
    const saved = [
      { type: 'assistant', message: { usage: { input_tokens: 10, cache_creation: { ephemeral_1h_input_tokens: 10 } } }, timestamp: '1970-01-01T00:00:00.005Z' },
      { type: 'assistant', message: { usage: { input_tokens: 99 } } },
    ];
    expect(contextOf(saved)).toEqual({ tokens: 10, cache: { at: 5, tier: '1h' } });
    expect(contextOf([])).toBeUndefined();
  });
});
