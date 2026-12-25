import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardBridge, Refused } from '../../shared/app/bridge';
import type { CommentAgent } from '../../shared/drawer/changes';
import { nextTurn } from '../../shared/testing/until';
import type { Page } from '../app/page';
import type { WrittenBox } from '../chat/chat-prompt-view';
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

// A message box as chat-prompt-view.ts makes one, its messages kept.
function messageBox({ refuses = false } = {}) {
  let value = '';
  const sent: string[] = [];
  const listeners: ((text: string) => void)[] = [];
  const box: WrittenBox = {
    text: () => value,
    edit(change) { value = change(value); },
    submit() {
      if (refuses) return;
      const text = value;
      value = '';
      sent.push(text);
      for (const listener of listeners) listener(text);
    },
    onSent: (listener) => void listeners.push(listener),
  };
  return { box, sent };
}

function sender(agents: Record<string, WrittenBox | undefined>, first: CommentAgent | Refused) {
  const at = { agent: first };
  const typed = vi.fn<DashboardBridge['sendComments']>(async () => at.agent);
  const said: string[] = [];
  const landed: number[] = [];
  const send = commentSender({
    bridge: { readChanges: async () => ({ branch: 'fix', base: 'origin/main', files: [] }), commentAgent: async () => at.agent, sendComments: typed },
    page: () => page, boxOf: (_page, pane) => agents[pane],
    landed: (_page, index) => landed.push(index), report: (message) => said.push(message), notice: (message) => said.push(message),
  });
  const press = async (times = 1): Promise<void> => {
    for (let each = 0; each < times; each += 1) send(page, '/w');
    await nextTurn();
    await nextTurn();
  };
  return { send: press, at, typed, said, landed };
}

const waiting = (): string[] => diffComments.all().filter((each) => !each.sent).map(({ id }) => id);

beforeEach(() => {
  kept.clear();
  for (const { id } of diffComments.all()) diffComments.remove(id);
});

describe('commentSender', () => {
  it('copies each comment into the worker\'s box as it is written, unsent, and takes a deleted one out', async () => {
    const { box, sent } = messageBox();
    const { said } = sender({ '0:2': box }, { pane: '0:2' });
    diffComments.put(comment('a'));
    diffComments.put(comment('b'));
    await nextTurn();
    expect(box.text()).toMatch(/one by one[^]*### a\.ts:1\n> \+a\nwhy a\?\n\n### b\.ts:1\n> \+a\nwhy b\?$/);
    expect([sent, waiting(), said[0]]).toEqual([[], ['a', 'b'], 'Comment copied into terminal 3\'s message box']);
    diffComments.put(comment('b', { text: 'reworded' }));
    diffComments.remove('a');
    await nextTurn();
    expect(box.text()).not.toContain('a.ts');
    expect(box.text()).toMatch(/### b\.ts:1\n> \+a\nreworded$/);
  });

  it('tells main which branch and folder they are on', async () => {
    const { box } = messageBox();
    sender({ '0:0': box }, { pane: '0:0' });
    diffComments.put(comment('a'));
    await nextTurn();
    expect(box.text()).toContain('### a.ts:1, branch fix in /w\n');
    diffComments.put(comment('b', { root: '/api/.worktrees/fix' }));
    await nextTurn();
    expect(box.text()).toContain('### b.ts:1, branch fix in .worktrees/fix\n');
  });

  it('marks sent what went out of the box, by its own Enter too, and not one taken out by hand', async () => {
    const { box } = messageBox();
    const { send } = sender({ '0:2': box }, { pane: '0:2' });
    diffComments.put(comment('a'));
    diffComments.put(comment('b'));
    await nextTurn();
    box.edit((text) => text.slice(0, text.indexOf('### b.ts')));
    box.submit();
    expect(waiting()).toEqual(['b']);
    await send();
    expect(waiting()).toEqual([]);
  });

  it('sends the box once for the key pressed twice, edits and all, and goes to the pane', async () => {
    const { box, sent } = messageBox();
    const { send, landed } = sender({ '0:2': box }, { pane: '0:2' });
    diffComments.put(comment('a'));
    diffComments.put(comment('b'));
    await nextTurn();
    box.edit((text) => `First, ${text.slice(0, text.indexOf('### b.ts'))}`);
    await send(2);
    expect([sent.length, landed, waiting()]).toEqual([1, [2], ['b']]);
    expect(sent[0]).toMatch(/^First, /);
  });

  it('puts every waiting comment in an emptied box before sending it', async () => {
    const { box, sent } = messageBox();
    diffComments.put(comment('a'));
    const { send } = sender({ '0:2': box }, { pane: '0:2' });
    diffComments.put(comment('b'));
    await nextTurn();
    box.edit(() => '');
    await send();
    expect(sent[0]).toMatch(/### a\.ts[^]*### b\.ts/);
    expect(waiting()).toEqual([]);
  });

  it('moves them to the box of the agent that has the branch now', async () => {
    const [main, worker] = [messageBox(), messageBox()];
    const { send, at } = sender({ '0:0': main.box, '0:2': worker.box }, { pane: '0:0' });
    diffComments.put(comment('a'));
    await nextTurn();
    at.agent = { pane: '0:2' };
    await send();
    expect([main.box.text(), worker.sent.length, waiting()]).toEqual(['', 1, []]);
  });

  it('keeps them for the send key when the worker is a terminal, and types them then', async () => {
    const { send, typed, said, landed } = sender({}, { pane: '0:2' });
    diffComments.put(comment('a'));
    await nextTurn();
    expect(said).toEqual(['The comment waits here: terminal 3 is a terminal, with no message box to copy it into. S sends it']);
    await send();
    expect(typed.mock.calls[0][2]).toMatch(/one by one[^]*### a\.ts:1/);
    expect([landed, waiting()]).toEqual([[2], []]);
  });

  it('leaves them waiting when refused', async () => {
    const { send, at, typed, said } = sender({}, { refused: 'two are there' });
    diffComments.put(comment('a'));
    await send();
    at.agent = { pane: '0:2' };
    typed.mockResolvedValueOnce({ refused: 'its shell is gone' });
    await send();
    expect(said).toEqual(['The comment waits here: two are there', 'The comments were not sent: two are there', 'The comments were not sent: its shell is gone']);
    expect(waiting()).toEqual(['a']);
  });

  it('takes one reworded out of the box it was in when no agent can have it now, and sends the new words', async () => {
    const { box, sent } = messageBox();
    const { send, at } = sender({ '0:0': box }, { pane: '0:0' });
    diffComments.put(comment('a'));
    await nextTurn();
    at.agent = { refused: '/w is not in /shop' };
    diffComments.put(comment('a', { text: 'reworded' }));
    await nextTurn();
    expect([box.text(), waiting()]).toEqual(['', ['a']]);
    at.agent = { pane: '0:0' };
    await send();
    expect(sent[0]).toMatch(/reworded$/);
  });

  it('says they were sent only once a message with them in is out', async () => {
    const { box } = messageBox({ refuses: true });
    const { send, said } = sender({ '0:2': box }, { pane: '0:2' });
    diffComments.put(comment('a'));
    await send();
    expect([said, waiting()]).toEqual([['Comment copied into terminal 3\'s message box'], ['a']]);
  });

  it('names the project of an agent on another page, and stays on this one', async () => {
    const { box } = messageBox();
    const { send, said, landed } = sender({ '1:2': box }, { pane: '1:2', project: 'api.fix' });
    diffComments.put(comment('a'));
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
