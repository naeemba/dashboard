import { describe, expect, it, vi } from 'vitest';
import type { ConversationPage } from '../../shared/app/bridge';
import { EMPTY_TRANSCRIPT, type ChatEvent, type Transcript } from '../../shared/chat/chat-transcript';
import { createConversation } from './chat-conversation';

const said = (text: string) => ({ type: 'user', uuid: text, parent_tool_use_id: null, message: { content: text } });
const sent = (text: string): ChatEvent => ({ kind: 'prompt', id: text, content: [{ type: 'text', text }] });
const page = (before: number | null, ...texts: string[]): ConversationPage => ({ messages: texts.map(said), before });

// A conversation on disk in three pages, the end first.
const PAGES = new Map<number | undefined, ConversationPage>([
  [undefined, page(20, 'five', 'six')], [20, page(10, 'three', 'four')], [10, page(null, 'one', 'two')],
]);
const fromDisk = (before?: number): Promise<ConversationPage> => Promise.resolve(PAGES.get(before) ?? page(null));

const textsOf = (transcript: Transcript) => transcript.entries.map((entry) => (entry.kind === 'user' ? entry.text : entry.kind));

function screen(answer = fromDisk) {
  let transcript: Transcript = EMPTY_TRANSCRIPT;
  const read = vi.fn(answer);
  const failed = vi.fn();
  const conversation = createConversation({ read, transcript: () => transcript, show: (shown) => { transcript = shown; }, failed });
  return { conversation, read, failed, texts: () => textsOf(transcript) };
}

describe('createConversation', () => {
  it('reads nothing until the screen is opened, then only the end, once', async () => {
    const { conversation, read, texts } = screen();
    expect(read).not.toHaveBeenCalled();
    await Promise.all([conversation.open(), conversation.open()]);
    await conversation.open();
    expect(read).toHaveBeenCalledTimes(1);
    expect(texts()).toEqual(['five', 'six']);
  });

  it('reads nothing for what a session says as it starts', () => {
    const { conversation, read } = screen();
    expect(conversation.holds({ kind: 'message', message: { type: 'system', subtype: 'status' } })).toBe(false);
    expect(read).not.toHaveBeenCalled();
  });

  it('puts one page further back on top each time, until the start', async () => {
    const { conversation, read, texts } = screen();
    await conversation.open();
    await Promise.all([conversation.earlier(), conversation.earlier()]);
    expect(texts()).toEqual(['three', 'four', 'five', 'six']);
    await conversation.earlier();
    expect(texts()).toEqual(['one', 'two', 'three', 'four', 'five', 'six']);
    expect(conversation.earlier()).toBeNull();
    expect(read).toHaveBeenCalledTimes(3);
  });

  it('reads all that is left for what needs the whole', async () => {
    const { conversation, texts } = screen();
    await conversation.whole();
    expect(texts()).toEqual(['one', 'two', 'three', 'four', 'five', 'six']);
  });

  it('shows what arrives before the end is read after it, and once when the read holds it too', async () => {
    const { conversation, texts } = screen(() => Promise.resolve(page(null, 'before', 'now')));
    expect(conversation.holds(sent('now'))).toBe(true);
    await conversation.open();
    expect(texts()).toEqual(['before', 'now']);
    expect(conversation.holds(sent('next'))).toBe(false);
  });

  it('still shows what arrived when the read fails, and says so', async () => {
    const { conversation, failed, texts } = screen(() => Promise.reject(new Error('gone')));
    conversation.holds(sent('now'));
    await conversation.open();
    expect(failed).toHaveBeenCalledTimes(1);
    expect(texts()).toEqual(['now']);
  });

  it('reads an earlier page again after its read failed', async () => {
    let isBusy = true;
    const { conversation, failed, texts } = screen((before) => (before === 20 && isBusy ? Promise.reject(new Error('busy')) : fromDisk(before)));
    await conversation.open();
    expect(await conversation.earlier()).toBe(false);
    expect(failed).toHaveBeenCalledTimes(1);
    isBusy = false;
    expect(await conversation.earlier()).toBe(true);
    expect(texts()).toEqual(['three', 'four', 'five', 'six']);
  });

  it('drops a read of the conversation it left, and hands back what waited on it', async () => {
    const { conversation, texts } = screen();
    conversation.holds(sent('now'));
    const reading = conversation.open();
    expect(textsOf(conversation.forget())).toEqual(['now']);
    await reading;
    expect(texts()).toEqual([]);
  });
});
