import type { ChatContent } from '../../shared/app/bridge';
import { heldNoticesText } from '../../shared/chat/held-notices';

// A notice the app types into a page's main (chat-sessions.ts's tell). Most ask main to act: a
// worker's report, a job's result, a conflict. One that only says something began or waits is
// information only, marked so where it is built, and is never typed by itself: every one costs main a
// whole turn re-reading its context to acknowledge a line. It is held, and goes in a block before the
// next message that wakes main anyway, a notice or what you type (chat-decision-19).
export type InformationOnly = { readonly informationOnly: string };
export type MainNotice = string | InformationOnly;

export const informationOnly = (text: string): InformationOnly => ({ informationOnly: text });

export const wakesMain = (notice: MainNotice): notice is string => typeof notice === 'string';

export const noticeText = (notice: MainNotice): string => (wakesMain(notice) ? notice : notice.informationOnly);

// A slash command must stay the message's first text, or the session reads it as words.
const isSlashCommand = (content: ChatContent) => content[0]?.type === 'text' && content[0].text.startsWith('/');

export function noticeHold() {
  const held = new Map<number, string[]>();
  // Every message that carried a slot's held notices, by id, so a withdrawal of any of them (Up, or a
  // worker's report read before its notice) puts back what it carried rather than losing it.
  const carriers = new Map<number, Map<string, string[]>>();
  return {
    hold(slot: number, text: string): void {
      const texts = held.get(slot);
      if (texts) texts.push(text);
      else held.set(slot, [text]);
    },
    // `content` sent by `send`, which answers its message id, with the slot's held notices before it.
    carry(slot: number, content: ChatContent, send: (content: ChatContent) => string): string {
      const texts = held.get(slot) ?? [];
      if (texts.length === 0 || isSlashCommand(content)) return send(content);
      held.delete(slot);
      const id = send([{ type: 'text', text: heldNoticesText(texts) }, ...content]);
      const slotCarriers = carriers.get(slot) ?? new Map<string, string[]>();
      carriers.set(slot, slotCarriers.set(id, texts));
      return id;
    },
    withdrawn(slot: number, id: string): void {
      const texts = carriers.get(slot)?.get(id);
      if (!texts) return;
      carriers.get(slot)?.delete(id);
      held.set(slot, [...texts, ...(held.get(slot) ?? [])]);
    },
    // The project closed: what was held about it goes with it.
    drop(slot: number): void {
      held.delete(slot);
      carriers.delete(slot);
    },
  };
}
