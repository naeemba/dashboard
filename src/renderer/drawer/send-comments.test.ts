import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardBridge, Refused } from '../../shared/app/bridge';
import type { CommentAgent } from '../../shared/drawer/changes';
import { nextTurn } from '../../shared/testing/until';
import type { Page } from '../app/page';
import type { ChatView } from '../chat/chat-view';
import type { LineComment } from './line-comments';

// The window's storage kept here.
const kept = vi.hoisted(() => {
  const items = new Map<string, string>();
  const localStorage = { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
  Object.assign(globalThis, { window: { localStorage } });
  return items;
});
const { diffComments } = await import('./comment-store');
const { paneChips } = await import('./comment-chips');
const { commentSender } = await import('./send-comments');

const comment = (id: string, over: Partial<LineComment> = {}): LineComment => ({
  id, root: '/w', branch: 'fix', name: `${id}.ts`, side: 'after', from: 1, to: 1, quote: ['+a'], text: `why ${id}?`, ...over,
});
const page = { slot: 0, focused: 0, project: { name: 'api', path: '/api' } } as Page;

// A screen's message box, sent as chat-view.ts sends it, its messages kept.
function messageBox(pane: string, typed = '', { refuses = false } = {}) {
  const sent: string[] = [];
  const box: ChatView['box'] = {
    text: () => typed,
    submit() {
      const message = paneChips.leave(pane, typed);
      if (!refuses) sent.push(message.text);
      message.settled(!refuses);
    },
  };
  return { box, sent };
}

function sender(boxes: Record<string, ChatView['box'] | undefined>, first: CommentAgent | Refused) {
  // The agent at work in each folder that has one of its own, `agent` in any other.
  const at: { agent: CommentAgent | Refused; in: Record<string, CommentAgent | Refused> } = { agent: first, in: {} };
  const typed = vi.fn<DashboardBridge['sendComments']>(async () => at.agent);
  const said: string[] = [];
  const landed: number[] = [];
  const made = commentSender({
    bridge: { readChanges: async () => ({ branch: 'fix', base: 'origin/main', files: [] }), commentAgent: async (_slot, root) => at.in[root] ?? at.agent, sendComments: typed },
    boxOf: (_page, pane) => boxes[pane],
    landed: (_page, index) => landed.push(index), report: (message) => said.push(message), notice: (message) => said.push(message),
  });
  // As the diff viewer keeps one: in the store, then to its agent.
  const put = async (...comments: LineComment[]): Promise<void> => {
    for (const each of comments) {
      diffComments.put(each);
      made.putOnAgent(page, each);
    }
    await nextTurn();
  };
  const send = async (times = 1): Promise<void> => {
    for (let each = 0; each < times; each += 1) made.send(page, '/w');
    await nextTurn();
  };
  return { put, made, send, at, typed, said, landed };
}

const on = (pane: string): string[] => paneChips.on(pane).map(({ id }) => id);
const waiting = (): string[] => diffComments.all().filter((each) => !each.sent).map(({ id }) => id);

beforeEach(() => {
  kept.clear();
  for (const { id } of diffComments.all()) diffComments.remove(id);
});

describe('commentSender', () => {
  it('puts each comment on its agent\'s pane as it is written, and sends none', async () => {
    const { box, sent } = messageBox('0:2');
    const { put, said } = sender({ '0:2': box }, { pane: '0:2' });
    await put(comment('a'), comment('b'));
    expect([on('0:2'), sent, waiting(), said]).toEqual([['a', 'b'], [], ['a', 'b'], []]);
  });

  it('tells main which branch and folder they are on', async () => {
    const { put } = sender({}, { pane: '0:0' });
    await put(comment('a'), comment('b', { root: '/api/.worktrees/fix' }), comment('c', { root: '/api' }));
    expect(['a', 'b', 'c'].map(paneChips.folderOf)).toEqual([{ branch: 'fix', folder: '/w' }, { branch: 'fix', folder: '.worktrees/fix' }, { branch: 'fix' }]);
  });

  it('sends the box once for the key pressed twice, the comments with it, and goes to the pane', async () => {
    const { box, sent } = messageBox('0:2', 'First,');
    const { put, send, landed } = sender({ '0:2': box }, { pane: '0:2' });
    await put(comment('a'), comment('b'));
    await send(2);
    expect([sent.length, landed, waiting()]).toEqual([1, [2], []]);
    expect(sent[0]).toMatch(/^First,\n\n[^]*### a\.ts:1[^]*### b\.ts:1/);
  });

  it('takes them, and any kept from before a restart, to the agent that has the branch now', async () => {
    const { box, sent } = messageBox('0:2');
    const { put, send, at } = sender({ '0:2': box }, { pane: '0:0' });
    diffComments.put(comment('old'));
    await put(comment('a'));
    at.agent = { pane: '0:2' };
    await send();
    expect(sent[0]).toMatch(/### old\.ts:1, branch fix\n[^]*### a\.ts:1, branch fix\n/);
    expect([on('0:0'), waiting()]).toEqual([[], []]);
  });

  it('types them to a worker in a terminal', async () => {
    const { put, send, typed, landed } = sender({}, { pane: '0:2' });
    await put(comment('a'));
    await send();
    expect(typed.mock.calls[0][2]).toMatch(/one by one[^]*### a\.ts:1/);
    expect([landed, waiting()]).toEqual([[2], []]);
  });

  it('sends a terminal all it has by the key, one from a branch it has left alone too', async () => {
    const { put, send, typed } = sender({}, { pane: '0:2' });
    await put(comment('a'), comment('old', { branch: 'before' }));
    await send();
    expect(typed.mock.calls[0][2]).toMatch(/### a\.ts:1, branch fix\n[^]*### old\.ts:1, branch before\n/);
    await put(comment('older', { branch: 'before' }));
    await send();
    expect(typed.mock.calls[1][2]).toMatch(/### older\.ts:1, branch before\n/);
    expect(waiting()).toEqual([]);
  });

  it('sends a terminal all it has from its own button, while it is at work in the folder of any', async () => {
    const { put, made, at, typed } = sender({}, { pane: '0:2' });
    await put(comment('old', { root: '/before' }), comment('a'));
    at.in['/before'] = { pane: '0:0' };
    made.send(page, '/before', '0:2');
    await nextTurn();
    expect(typed.mock.calls.map(([, root, text, focused]) => [root, text.match(/### \w+/g), focused])).toEqual([['/w', ['### old', '### a'], '0:2']]);
    expect(waiting()).toEqual([]);
  });

  it('sends none from a terminal\'s own button to main or another worker', async () => {
    const { box, sent } = messageBox('0:0', 'a draft of mine');
    const { put, made, at, typed, said } = sender({ '0:0': box }, { pane: '0:2' });
    await put(comment('a'));
    for (const pane of ['0:0', '0:3']) {
      at.agent = { pane };
      made.send(page, '/w', '0:2');
      await nextTurn();
    }
    expect([sent, typed.mock.calls, on('0:2')]).toEqual([[], [], ['a']]);
    expect(said).toEqual(Array(2).fill('The comments were not sent: terminal 3 is not at work in their folder any more. S in the changes of the folder it is in now sends them, or S in their own folder\'s if its agent is gone'));
  });

  it('sends none behind a slash command in the box', async () => {
    const { box, sent } = messageBox('0:0', '/model');
    const { put, send, said } = sender({ '0:0': box }, { pane: '0:0' });
    await put(comment('a'));
    await send();
    expect([sent, on('0:0'), said.at(-1)]).toEqual([[], ['a'], 'The comments were not sent: main\'s message box holds a command. Send or clear it first']);
  });

  it('leaves them waiting when refused', async () => {
    const { put, send, at, typed, said } = sender({}, { refused: 'two are there' });
    await put(comment('a'));
    await send();
    at.agent = { pane: '0:2' };
    typed.mockResolvedValueOnce({ refused: 'its shell is gone' });
    await send();
    typed.mockRejectedValueOnce(new Error('the app is closing'));
    await send();
    expect(said).toEqual([
      'The comment waits in api\'s changes: two are there', 'The comments were not sent: two are there',
      'The comments were not sent: its shell is gone', 'The comments were not sent: the app is closing',
    ]);
    expect(on('0:2')).toEqual(['a']);
  });

  it('sends the new words of one reworded while no agent could have it', async () => {
    const { box, sent } = messageBox('0:0');
    const { put, send, at } = sender({ '0:0': box }, { pane: '0:0' });
    await put(comment('a'));
    at.agent = { refused: '/w is not in /shop' };
    await put(comment('a', { text: 'reworded' }));
    expect(waiting()).toEqual(['a']);
    at.agent = { pane: '0:0' };
    await send();
    expect(sent[0]).toMatch(/reworded$/);
  });

  it('says they were sent only once the message with them in is out', async () => {
    const { box } = messageBox('0:2', '', { refuses: true });
    const { put, send, said } = sender({ '0:2': box }, { pane: '0:2' });
    await put(comment('a'));
    await send();
    expect([said, on('0:2')]).toEqual([[], ['a']]);
    paneChips.leave('0:2', '').settled(true);
    expect([said, waiting()]).toEqual([['Comments sent to terminal 3'], []]);
  });

  it('names the project of an agent on another page, and stays on this one', async () => {
    const { box } = messageBox('1:2');
    const { put, send, said, landed } = sender({ '1:2': box }, { pane: '1:2', project: 'api.fix' });
    await put(comment('a'));
    await send();
    expect([said, landed]).toEqual([['Comment added to terminal 3 · api.fix, to go with your next message', 'Comments sent to terminal 3 · api.fix'], []]);
  });

  it('sends nothing with no comment waiting', async () => {
    const { box, sent } = messageBox('0:2', 'a draft of mine');
    const { send, said } = sender({ '0:2': box }, { pane: '0:2' });
    await send();
    expect([sent, said]).toEqual([[], ['No comment is waiting to be sent']]);
  });
});
