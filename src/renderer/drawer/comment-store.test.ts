import { describe, expect, it } from 'vitest';
import type { LineComment } from './line-comments';
import { commentStore } from './comment-store';

const comment = (id: string): LineComment => ({ id, root: '/w', branch: 'fix', name: 'a.ts', side: 'after', from: 1, to: 1, quote: ['+a'], text: id });

describe('commentStore', () => {
  it('keeps each change across a restart, one edited while it was being sent still to send, and tells who listens until they stop', () => {
    const kept = new Map<string, string>();
    const storage = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };
    const store = commentStore(() => storage);
    let told = 0;
    const stop = store.onChange(() => { told += 1; });
    store.put(comment('one'));
    store.put(comment('two'));
    store.put({ ...comment('one'), text: 'edited' });
    store.markSent([comment('two'), comment('one')]);
    expect(commentStore(() => storage).all()).toEqual([{ ...comment('one'), text: 'edited' }, { ...comment('two'), sent: true }]);
    stop();
    store.remove('one');
    expect(commentStore(() => storage).all().map((each) => each.id)).toEqual(['two']);
    expect(told).toBe(4);
  });
});
