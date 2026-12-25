import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardBridge, Refused } from '../../shared/app/bridge';
import type { CommentAgent } from '../../shared/drawer/changes';
import { nextTurn } from '../../shared/testing/until';
import type { Page } from '../app/page';
import type { BoxWatcher, WrittenBox } from '../chat/chat-prompt-view';
import type { LineComment } from './line-comments';

// The window's storage kept here.
const kept = vi.hoisted(() => {
  const items = new Map<string, string>();
  const localStorage = { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
  Object.assign(globalThis, { window: { localStorage } });
  return items;
});
const { diffComments } = await import('./comment-store');
const { commentSender } = await import('./send-comments');

const comment = (id: string, over: Partial<LineComment> = {}): LineComment => ({
  id, root: '/w', branch: 'fix', name: `${id}.ts`, side: 'after', from: 1, to: 1, quote: ['+a'], text: `why ${id}?`, ...over,
});
const page = { slot: 0, focused: 0, project: { path: '/api' } } as Page;

// A message box as chat-prompt-view.ts makes one, its messages kept. `taken` is what becomes of the next.
function messageBox() {
  let value = '';
  const sent: string[] = [];
  const watchers: BoxWatcher[] = [];
  const at = { taken: Promise.resolve(true) };
  const empty = (): void => {
    for (const watcher of watchers) watcher.emptied(value);
    value = '';
  };
  const box: WrittenBox = {
    text: () => value,
    edit(change) { value = change(value); },
    submit() {
      const text = value;
      empty();
      sent.push(text);
      for (const watcher of watchers) watcher.left(text, at.taken);
    },
    watch: (watcher) => void watchers.push(watcher),
  };
  const back = (text: string): void => {
    value = text;
    for (const watcher of watchers) watcher.back(text);
  };
  return { box, sent, at, empty, back };
}

function sender(agents: Record<string, WrittenBox | undefined>, first: CommentAgent | Refused) {
  const at = { agent: first };
  const typed = vi.fn<DashboardBridge['sendComments']>(async () => at.agent);
  const said: string[] = [];
  const landed: number[] = [];
  const made = commentSender({
    bridge: { readChanges: async () => ({ branch: 'fix', base: 'origin/main', files: [] }), commentAgent: async () => at.agent, sendComments: typed },
    boxOf: (_page, pane) => agents[pane],
    landed: (_page, index) => landed.push(index), report: (message) => said.push(message), notice: (message) => said.push(message),
  });
  const settle = async (): Promise<void> => { await nextTurn(); await nextTurn(); };
  // As the diff viewer keeps one: in the store, then to the box.
  const put = async (...comments: LineComment[]): Promise<void> => {
    for (const each of comments) {
      diffComments.put(each);
      made.copy(page, each);
    }
    await settle();
  };
  const send = async (times = 1): Promise<void> => {
    for (let each = 0; each < times; each += 1) made.send(page, '/w');
    await settle();
  };
  return { put, send, settle, at, typed, said, landed };
}

const waiting = (): string[] => diffComments.all().filter((each) => !each.sent).map(({ id }) => id);

beforeEach(() => {
  kept.clear();
  for (const { id } of diffComments.all()) diffComments.remove(id);
});

describe('commentSender', () => {
  it('copies each comment into the worker\'s box as it is written, unsent, and takes a deleted one out', async () => {
    const { box, sent } = messageBox();
    const { put, settle, said } = sender({ '0:2': box }, { pane: '0:2' });
    await put(comment('a'), comment('b'));
    expect(box.text()).toMatch(/one by one[^]*### a\.ts:1\n> \+a\nwhy a\?\n\n### b\.ts:1\n> \+a\nwhy b\?$/);
    expect([sent, waiting(), said[0]]).toEqual([[], ['a', 'b'], 'Comment copied into terminal 3\'s message box']);
    await put(comment('b', { text: 'reworded' }));
    diffComments.remove('a');
    await settle();
    expect(box.text()).toMatch(/quoted lines\.\n\n### b\.ts:1\n> \+a\nreworded$/);
  });

  it('tells main which branch and folder they are on', async () => {
    const { box } = messageBox();
    const { put } = sender({ '0:0': box }, { pane: '0:0' });
    await put(comment('a'), comment('b', { root: '/api/.worktrees/fix' }), comment('c', { root: '/api' }));
    expect(box.text().split('\n').filter((line) => line.startsWith('#'))).toEqual([
      '### a.ts:1, branch fix in /w', '### b.ts:1, branch fix in .worktrees/fix', '### c.ts:1',
    ]);
  });

  it('marks sent what went out of the box, by its own Enter too, and not one taken out by hand', async () => {
    const { box } = messageBox();
    const { put, send, settle } = sender({ '0:2': box }, { pane: '0:2' });
    await put(comment('a'), comment('b'));
    box.edit((text) => text.slice(0, text.indexOf('### b.ts')));
    box.submit();
    await settle();
    expect(waiting()).toEqual(['b']);
    await send();
    expect(waiting()).toEqual([]);
  });

  it('sends the box once for the key pressed twice, edits and all, and goes to the pane', async () => {
    const { box, sent } = messageBox();
    const { put, send, landed } = sender({ '0:2': box }, { pane: '0:2' });
    await put(comment('a'), comment('b'));
    box.edit((text) => `First, ${text.slice(0, text.indexOf('### b.ts'))}`);
    await send(2);
    expect([sent.length, landed, waiting()]).toEqual([1, [2], ['b']]);
    expect(sent[0]).toMatch(/^First, /);
  });

  it('puts every waiting comment in a box that holds none before sending it', async () => {
    const { box, sent } = messageBox();
    diffComments.put(comment('a'));
    const { put, send } = sender({ '0:2': box }, { pane: '0:2' });
    await put(comment('b'));
    box.edit(() => '');
    await send();
    expect(sent[0]).toMatch(/### a\.ts[^]*### b\.ts/);
    expect(waiting()).toEqual([]);
  });

  it('puts the ones the stash key took away back in beside a newer one', async () => {
    const { box, sent, empty } = messageBox();
    const { put, send } = sender({ '0:2': box }, { pane: '0:2' });
    await put(comment('a'));
    empty();
    await put(comment('b'));
    await send();
    expect(sent[0]).toMatch(/### b\.ts[^]*### a\.ts/);
    expect(waiting()).toEqual([]);
  });

  it('waits for the agent to have a message, and sends none of it twice meanwhile', async () => {
    const { box, sent, at } = messageBox();
    let took: (isTaken: boolean) => void = () => undefined;
    at.taken = new Promise((resolve) => { took = resolve; });
    const { put, send, settle, said } = sender({ '0:2': box }, { pane: '0:2' });
    await put(comment('a'), comment('b'));
    await send();
    await send();
    expect([sent.length, waiting(), said.at(-1)]).toEqual([1, ['a', 'b'], 'No comment is waiting to be sent']);
    // Reworded on its way: the agent has the older words.
    await put(comment('b', { text: 'reworded' }));
    took(true);
    await settle();
    expect(waiting()).toEqual(['b']);
    expect(box.text()).toContain('reworded');
  });

  it('has them waiting again when the message was not taken, or was taken back unread', async () => {
    const { box, sent, at, back } = messageBox();
    const { put, send, settle } = sender({ '0:2': box }, { pane: '0:2' });
    at.taken = Promise.resolve(false);
    await put(comment('a'), comment('b'));
    await send();
    expect(waiting()).toEqual(['a', 'b']);
    box.edit(() => sent[0]);
    at.taken = Promise.resolve(true);
    await send();
    expect([sent[1], waiting()]).toEqual([sent[0], []]);
    diffComments.remove('b');
    back(sent[1]);
    expect(waiting()).toEqual(['a']);
    diffComments.remove('a');
    await settle();
    expect(box.text()).not.toContain('a.ts');
  });

  it('puts nothing behind a slash command, which would take it as its own', async () => {
    const { box, sent } = messageBox();
    box.edit(() => '/model');
    const { put, send, said } = sender({ '0:0': box }, { pane: '0:0' });
    await put(comment('a'));
    await send();
    expect([box.text(), sent, waiting()]).toEqual(['/model', [], ['a']]);
    expect(said).toEqual([
      'The comment waits here: main\'s message box holds a command',
      'The comments were not sent: main\'s message box holds a command. Send or clear it first',
    ]);
  });

  it('moves them, with what was changed there, to the agent that has the branch now', async () => {
    const [main, worker] = [messageBox(), messageBox()];
    const { put, send, at, typed } = sender({ '0:0': main.box, '0:2': worker.box }, { pane: '0:0' });
    await put(comment('a'));
    main.box.edit((text) => `${text} And a test`);
    at.agent = { pane: '0:2' };
    await send();
    expect([main.box.text(), waiting()]).toEqual(['', []]);
    expect(worker.sent[0]).toMatch(/### a\.ts:1\n> \+a\nwhy a\? And a test$/);
    at.agent = { pane: '0:0' };
    await put(comment('b'));
    main.box.edit((text) => `${text} Too`);
    at.agent = { pane: '0:3' };
    await send();
    expect(typed.mock.calls[0][2]).toMatch(/### b\.ts:1\n> \+a\nwhy b\? Too$/);
    expect([main.box.text(), waiting()]).toEqual(['', []]);
  });

  it('keeps them for the send key when the worker is a terminal, and types them then', async () => {
    const { put, send, typed, said, landed } = sender({}, { pane: '0:2' });
    await put(comment('a'));
    expect(said).toEqual(['The comment waits here: terminal 3 is a terminal, with no message box to copy it into. S sends it']);
    await send();
    expect(typed.mock.calls[0][2]).toMatch(/one by one[^]*### a\.ts:1/);
    expect([landed, waiting()]).toEqual([[2], []]);
  });

  it('leaves them waiting when refused', async () => {
    const { put, send, at, typed, said } = sender({}, { refused: 'two are there' });
    await put(comment('a'));
    await send();
    at.agent = { pane: '0:2' };
    typed.mockResolvedValueOnce({ refused: 'its shell is gone' });
    await send();
    expect(said).toEqual(['The comment waits here: two are there', 'The comments were not sent: two are there', 'The comments were not sent: its shell is gone']);
    expect(waiting()).toEqual(['a']);
  });

  it('names the project of an agent on another page, and stays on this one', async () => {
    const { box } = messageBox();
    const { put, send, said, landed } = sender({ '1:2': box }, { pane: '1:2', project: 'api.fix' });
    await put(comment('a'));
    await send();
    expect([said.at(-1), landed]).toEqual(['Comments sent to terminal 3 · api.fix', []]);
  });

  it('sends nothing with no comment waiting', async () => {
    const { box, sent } = messageBox();
    box.edit(() => 'a draft of mine');
    const { send, said } = sender({ '0:2': box }, { pane: '0:2' });
    await send();
    expect([sent, said]).toEqual([[], ['No comment is waiting to be sent']]);
  });
});
