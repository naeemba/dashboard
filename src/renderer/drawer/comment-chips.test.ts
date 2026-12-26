import { describe, expect, it, vi } from 'vitest';
import type { LineComment } from './line-comments';

vi.hoisted(() => { Object.assign(globalThis, { window: { localStorage: { getItem: () => null, setItem: () => undefined } } }); });
const { commentStore } = await import('./comment-store');
const { commentChips } = await import('./comment-chips');

const comment = (id: string, text = `why ${id}?`): LineComment => ({
  id, root: '/w', branch: 'fix', name: `${id}.ts`, side: 'after', from: 1, to: 1, quote: ['+a'], text,
});

function chips(...ids: string[]) {
  const items = new Map<string, string>();
  const store = commentStore(() => ({ getItem: (key) => items.get(key) ?? null, setItem: (key, value) => void items.set(key, value) }));
  const made = commentChips(store);
  for (const id of ids) {
    store.put(comment(id));
    made.place(id, '0:2', null);
  }
  return { store, made, on: (pane = '0:2') => made.on(pane).map(({ id }) => id), sent: () => store.all().filter((each) => each.sent).map(({ id }) => id) };
}

describe('commentChips', () => {
  it('has a pane\'s waiting comments in the order written, as the store has them now', () => {
    const { store, made, on } = chips('a', 'b', 'c');
    made.place('c', '0:0', { branch: 'fix', folder: '/w' });
    store.remove('a');
    expect([on(), on('0:0'), made.folderOf('c'), made.folderOf('b')]).toEqual([['b'], ['c'], { branch: 'fix', folder: '/w' }, null]);
  });

  it('writes them out in the message that leaves, and marks them sent once it is there', () => {
    const { made, on, sent } = chips('a', 'b');
    const told = vi.fn();
    made.onChange('0:2', told);
    const message = made.leave('0:2', 'Look');
    expect(message.text).toMatch(/^Look\n\nAnswer my[^]*### a\.ts:1[^]*### b\.ts:1/);
    expect([on(), sent()]).toEqual([[], []]);
    message.settled(true);
    expect([on(), sent(), told.mock.calls.length]).toEqual([[], ['a', 'b'], 2]);
  });

  it('sends only the ones asked for, and leaves the rest on the pane', () => {
    const { made, on } = chips('a', 'b');
    const message = made.leave('0:2', '', [comment('b')]);
    message.settled(true);
    expect([message.text.includes('a.ts'), on()]).toEqual([false, ['a']]);
  });

  it('leaves a pane that is gone, so the next one with its number gets none of them', () => {
    const { store, made, on, sent } = chips('a', 'b');
    const told = vi.fn();
    made.onChange('0:2', told);
    const message = made.leave('0:2', '', [comment('a')]);
    message.settled(true);
    told.mockClear();
    made.place('c', '0:3', null);
    store.put(comment('c'));
    told.mockClear();
    made.forget('0:2');
    store.put(comment('b', 'reworded'));
    expect([on(), on('0:3'), sent(), told.mock.calls.length]).toEqual([[], ['c'], ['a'], 0]);
    expect(made.back('0:2', message.text)).toBe(message.text);
  });

  it('has them on the pane again when the message did not get there', () => {
    const { made, on, sent } = chips('a');
    made.leave('0:2', '').settled(false);
    expect([on(), sent()]).toEqual([['a'], []]);
  });

  it('keeps one reworded on its way waiting, as the agent got the older words', () => {
    const { store, made, on, sent } = chips('a');
    const message = made.leave('0:2', '');
    store.put(comment('a', 'reworded'));
    expect(on()).toEqual(['a']);
    message.settled(true);
    expect([on(), sent()]).toEqual([['a'], []]);
  });

  it('lets a command and a message with none go as typed', () => {
    const { made, on } = chips('a');
    const command = made.leave('0:2', '/model opus');
    command.settled(true);
    expect([command.text, on()]).toEqual(['/model opus', ['a']]);
    expect(made.leave('0:3', 'hello').text).toBe('hello');
  });

  it('gives back what was typed and the comments still kept, for a message taken back unread', () => {
    const { store, made, on } = chips('a', 'b');
    const message = made.leave('0:2', 'costs $& more');
    message.settled(true);
    store.remove('b');
    expect(made.back('0:3', message.text)).toBe(message.text);
    expect([made.back('0:2', message.text), on()]).toEqual(['costs $& more', ['a']]);
    expect(made.back('0:2', 'never sent with any')).toBe('never sent with any');
  });
});
