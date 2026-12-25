import { describe, expect, it } from 'vitest';
import { layoutStore } from './diff-layout';

describe('layoutStore', () => {
  it('starts unified, keeps the choice across a restart, and tells who listens until they stop', () => {
    const kept = new Map<string, string>();
    const storage = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };
    const store = layoutStore(() => storage);
    let told = 0;
    const stop = store.onChange(() => { told += 1; });
    expect(store.isSplit()).toBe(false);
    store.toggle();
    expect([store.isSplit(), layoutStore(() => storage).isSplit(), told]).toEqual([true, true, 1]);
    stop();
    store.toggle();
    expect([store.isSplit(), layoutStore(() => storage).isSplit(), told]).toEqual([false, false, 1]);
  });
});
