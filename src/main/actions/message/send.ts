import type { Address } from '../../messages/message-store';
import { sessionMessageText } from '../../../shared/chat/session-message';
import { action } from '../action';
import { addressOrNull, isFilledText } from '../input';

// One session's message to another, of its own project or any other (`dashboard message send`,
// docs/messages). `from` is the door's, read off the session that asks and never off the text.

type MessageSendInput = { from: Address; to: string; text: string };

type MessageSendPorts = {
  // The session that goes by the name: one running now, or the main of a project opened before.
  addressOf(name: string): Address | null;
  nameOf(at: Address): string;
  // The names a message can go to now, for a refusal.
  names(): string[];
  // Whether the session's project is open, so it is given the message now.
  isOpen(to: Address): boolean;
  // Written, then given to the session. Answers why nothing was, or null.
  give(to: Address, text: string, from: Address): string | null;
};

export const messageSend = action<MessageSendPorts, MessageSendInput, { output: string }>('message.send', {
  words: [],
  input({ from, to, text }) {
    const sender = addressOrNull(from);
    return sender !== null && isFilledText(to) && isFilledText(text) ? { from: sender, to, text } : { refused: 'message send takes a session\'s name and a text' };
  },
  async run(ports, { from, to: name, text }) {
    const to = ports.addressOf(name);
    if (to === null) return { refused: `no session is called ${name}. Open now: ${ports.names().join(', ')}` };
    if (to.project === from.project && to.place === from.place) return { refused: `${name} is this session` };
    const refused = ports.give(to, sessionMessageText(ports.nameOf(from), text), from);
    if (refused !== null) return { refused };
    return { output: ports.isOpen(to) ? `sent to ${name}` : `kept for ${name}: its project is not open, and it is given this once the project opens` };
  },
});
