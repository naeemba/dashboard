import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardBridge, Refused } from '../../shared/app/bridge';
import type { CommentReply } from '../../shared/drawer/changes';
import { nextTurn } from '../../shared/testing/until';
import type { Page } from '../app/page';
import type { LineComment } from './line-comments';

// The sheet's question answered from here, and the comments kept here rather than in the window's storage.
const asked: string[] = [];
let answer = false;
vi.mock('../app/overlay', () => ({ confirmOverlay: async (question: string) => { asked.push(question); return answer; } }));
const waiting: LineComment = { id: 'c1', root: '/w', branch: 'fix', name: 'a.ts', side: 'after', from: 1, to: 1, quote: ['+a'], text: 'why?' };
const store = vi.hoisted(() => ({ comments: [] as unknown[], sent: [] as unknown[] }));
vi.mock('./comment-store', () => ({ diffComments: { all: () => store.comments, markSent: (sent: unknown[]) => store.sent.push(...sent) } }));

const { commentSender } = await import('./send-comments');

const page = { slot: 0, focused: 0 } as Page;
const NOBODY: CommentReply = { pane: null, opened: null };

function sender(...replies: (CommentReply | Refused)[]) {
  const sendComments = vi.fn<DashboardBridge['sendComments']>(async () => replies.shift() ?? NOBODY);
  const said: string[] = [];
  const landed: number[] = [];
  const send = commentSender({
    bridge: { readChanges: async () => ({ branch: 'fix', base: 'origin/main', files: [] }), sendComments },
    landed: (_page, index) => landed.push(index), report: (message) => said.push(message), notice: (message) => said.push(message),
  });
  const press = async (times = 1): Promise<void> => {
    for (let each = 0; each < times; each += 1) send(page, '/w');
    await nextTurn();
  };
  return { send: press, sendComments, said, landed };
}

beforeEach(() => {
  vi.stubGlobal('HTMLElement', class {});
  vi.stubGlobal('document', { activeElement: null });
  asked.length = 0;
  answer = false;
  store.comments = [waiting];
  store.sent = [];
});

describe('commentSender', () => {
  it('sends once for the key pressed twice, marks them sent and goes to the pane', async () => {
    const { send, sendComments, landed } = sender({ pane: '0:2', opened: null });
    await send(2);
    expect(sendComments).toHaveBeenCalledTimes(1);
    expect([store.sent, landed]).toEqual([[waiting], [2]]);
  });

  it('leaves them waiting when they were refused, and sends again when asked again', async () => {
    const { send, said, landed } = sender({ refused: 'its shell is gone' }, { pane: '0:2', opened: null });
    await send();
    expect([store.sent, landed, said]).toEqual([[], [], ['The comments were not sent: its shell is gone']]);
    await send();
    expect(store.sent).toEqual([waiting]);
  });

  it('starts an agent only once told to', async () => {
    const { send, sendComments } = sender(NOBODY, NOBODY, { pane: null, opened: { index: 4, open: {} as never } });
    await send();
    expect([asked.length, store.sent, sendComments.mock.calls.map((call) => call[3])]).toEqual([1, [], [false]]);
    answer = true;
    await send();
    expect([store.sent, sendComments.mock.calls.map((call) => call[3])]).toEqual([[waiting], [false, false, true]]);
  });

  it('names the project of an agent on another page, and stays on this one', async () => {
    const { send, said, landed } = sender({ pane: '1:2', project: 'api.fix', opened: null });
    await send();
    expect([said, landed]).toEqual([['Comments sent to terminal 3 · api.fix'], []]);
  });

  it('sends nothing with no comment waiting', async () => {
    store.comments = [{ ...waiting, sent: true }];
    const { send, sendComments } = sender();
    await send();
    expect(sendComments).not.toHaveBeenCalled();
  });
});
