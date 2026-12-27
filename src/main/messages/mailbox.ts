import { randomUUID } from 'node:crypto';
import type { ChatContent } from '../../shared/app/bridge';
import { heldNoticesText } from '../../shared/chat/held-notices';
import { MAYBE_REPEATED, MAYBE_REPEATED_SHORT } from '../../shared/chat/session-message';
import { noticeText, wakesMain, type MainNotice } from './notice';
import type { Address, MessageStore, Outgoing } from './message-store';

// The one path by which the app says anything to a session (docs/messages): written to the records,
// marked, handed over, marked again once the session took it. So a quit at any point leaves a row that
// says where the message got to, and the next launch goes on from it.
//
// How a session is reached is `reach`'s, the one place a new way in is added.

// Gives the session a prompt under `key`. `queued`: it says itself when it takes it (taken). `given`:
// nothing will say, so it counts as delivered now. `writtenFor`: the session it was let through to, where
// another at its place may not get it (messages-decision-9).
export type Hand = (key: string, content: ChatContent, writtenFor?: string) => 'queued' | 'given';

export type MailboxPorts = {
  store: MessageStore;
  // How the session at the address is given a prompt now, or null while there is none there.
  reach(to: Address): Hand | null;
  // The session of the agent in the sandbox there now, undefined when that is no such agent.
  sessionAt(at: Address): string | undefined;
  // What agents in the sandbox had written for the session there was dropped.
  dropped(to: Address): void;
};

export type Mailbox = ReturnType<typeof mailbox>;

// A slash command must stay the message's first text, or the session reads it as words.
const isSlashCommand = (content: ChatContent) => content[0]?.type === 'text' && content[0].text.startsWith('/');

const block = (text: string): ChatContent[number] => ({ type: 'text', text });

export function mailbox({ store, reach, sessionAt, dropped }: MailboxPorts) {
  // Written in this run and not due yet: a worker's report waiting for its main's turn to end
  // (draft). Not kept, so after a restart a draft goes out like any other.
  const drafts = new Set<string>();

  // `content` as the prompt `key`, with the notices held for the session before it.
  function carrying(to: Address, key: string, content: ChatContent): ChatContent {
    if (isSlashCommand(content)) return content;
    const held = store.outgoing(to, 'waits');
    if (held.length === 0) return content;
    store.hand(key, held.map((each) => each.key));
    return [block(heldNoticesText(held.map(({ text, repeated }) => (repeated ? text + MAYBE_REPEATED_SHORT : text)))), ...content];
  }

  const isInSandbox = (at: Address): boolean => sessionAt(at) !== undefined;

  function handOver(to: Address, { key, text, repeated, writtenFor }: Outgoing, hand: Hand): void {
    store.hand(key, [key]);
    const content = carrying(to, key, repeated ? [block(text), block(MAYBE_REPEATED)] : [block(text)]);
    if (hand(key, content, writtenFor) === 'given') store.taken(key);
  }

  // Everything written for the session and due, in the order it was written. Nothing while there is no
  // session to give it to.
  function deliver(to: Address): void {
    const hand = reach(to);
    if (hand === null) return;
    // It was let through to an agent that may do no more than its writer. A page's main can be the person's own
    // Claude screen by now, which would do what it says with all their rights (messages-decision-8).
    if (!isInSandbox(to) && store.dropFromSandbox(to)) dropped(to);
    for (const message of store.outgoing(to, 'wakes')) if (!drafts.has(message.key)) handOver(to, message, hand);
  }

  // Said to the session at the address, by the session `from` or, for null, the app. Answers the key
  // `withdraw` takes it back by. With nobody there it waits for a session to be.
  function send(to: Address, notice: MainNotice, from: Address | null = null): string {
    const key = randomUUID();
    const text = noticeText(notice);
    const fromSandbox = from !== null && isInSandbox(from);
    const written = store.write({ key, from, to, text, urgency: wakesMain(notice) ? 'wakes' : 'waits', fromSandbox, writtenFor: fromSandbox ? sessionAt(to) : undefined });
    if (written && !wakesMain(notice)) return key;
    if (written) deliver(to);
    // A disk that will not take it costs the record, not the message.
    else reach(to)?.(key, carrying(to, key, [block(text)]));
    return key;
  }

  return {
    send,
    deliver,
    carrying,
    // A message known now and due later, or never: written, so a quit before then does not lose it.
    draft(to: Address, text: string): string {
      const key = randomUUID();
      drafts.add(key);
      store.write({ key, from: null, to, text, urgency: 'wakes' });
      return key;
    },
    // The draft due, as `text` says it by now. One that was never written is sent as a new message.
    // For one whose project closed meanwhile it stays written, and goes out when that opens.
    sendDraft(to: Address, key: string, text: string): string {
      drafts.delete(key);
      const written = store.revise(key, text);
      if (!written) return send(to, text);
      deliver(to);
      return key;
    },
    // Taken back while it was still only written; false once it was handed over.
    dropDraft(key: string): boolean {
      drafts.delete(key);
      return store.dropWritten(key);
    },
    // The session took the prompt `key`, or gave it back unread.
    taken: store.taken,
    withdrawn: store.withdrawn,
    // The session there ended. What it had not taken goes to the next one, marked as maybe a repeat.
    ended: store.recover,
    // Whether a session there would be given something at once.
    waiting: (to: Address): boolean => store.outgoing(to, 'wakes').some(({ key }) => !drafts.has(key)),
    // The worker there is gone, and the next one at its place is somebody else.
    forget: store.forget,
    projectClosed: store.closeProject,
  };
}
