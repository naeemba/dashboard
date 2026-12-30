import type { ConversationPage } from '../../shared/app/bridge';
import { sentIds, withPageBefore } from './chat-earlier';
import { applyEvent, withEarlier, type ChatEvent, type Transcript } from '../../shared/chat/chat-transcript';

// What a Claude screen has read of its conversation. The end of it is read once the screen is looked at,
// not when its page is built, or a launch would hold every open project's conversation in memory for
// nobody; a page further back each time the reader gets there, and the rest for what needs all of it.

export type ConversationPorts = {
  read(before?: number): Promise<ConversationPage>;
  transcript(): Transcript;
  // The conversation with what was read in it: its end, or an earlier page over what was there.
  show(transcript: Transcript, came: 'end' | 'earlier'): void;
  failed(error: unknown): void;
};

export type Conversation = {
  // The end read, once.
  open(): Promise<void>;
  // Whether the event waits for that read, which it starts: it goes after what is on disk.
  holds(event: ChatEvent): boolean;
  // One page further back, true once it is shown; null when there is none to read. A paint asks again and
  // again, so after a read that failed only the reader is answered.
  earlier(asker: 'reader' | 'paint'): Promise<boolean> | null;
  // All of it read, false when some of it could not be, which `failed` has then been told, or when the
  // conversation was left meanwhile.
  whole(): Promise<boolean>;
  // Another conversation: nothing of it is read. Answers this one's transcript with what still waited.
  forget(): Transcript;
};

// What a session says of itself as it starts, before any turn. A worker's session starts at launch on a
// screen nobody may look at, so these read nothing; nor does a setting changed on another screen.
const STARTING = new Set<unknown>(['status', 'session_state_changed', 'commands_changed', 'hook_started', 'hook_response']);
const isStarting = (event: ChatEvent): boolean => event.kind === 'configured'
  || (event.kind === 'message' && event.message.type === 'system' && STARTING.has(event.message.subtype));

export function createConversation(ports: ConversationPorts): Conversation {
  let opening: Promise<void> | null = null;
  let isOpen = false;
  let held: ChatEvent[] = [];
  let before: number | null = null;
  let paging: Promise<boolean> | null = null;
  let hasFailed = false;
  // Why the end could not be read. It is not read again: by then the events are drawn without it.
  let endFailure: { error: unknown } | null = null;
  // Bumped by another conversation, so a read of this one that comes back after it is dropped.
  let resets = 0;

  // The session writes a message to disk as it sends it, so a read may hold what waits here: that and all
  // after it is left to the events.
  function opened(page: ConversationPage): void {
    const waiting = held;
    held = [];
    isOpen = true;
    before = page.before;
    const live = sentIds(waiting);
    const at = page.messages.findIndex((message) => live.has(message.uuid));
    const read = withEarlier(ports.transcript(), at === -1 ? page.messages : page.messages.slice(0, at));
    ports.show(waiting.reduce(applyEvent, read), 'end');
  }

  function open(): Promise<void> {
    const asked = resets;
    opening ??= ports.read().then((page) => {
      if (asked === resets) opened(page);
    }, (error: unknown) => {
      if (asked !== resets) return;
      ports.failed(error);
      endFailure = { error };
      opened({ messages: [], before: null });
    });
    return opening;
  }

  // The page ahead of `from`, or all of them as one, which is then drawn once.
  async function pageBefore(from: number, isAll: boolean): Promise<ConversationPage> {
    const pages: ConversationPage[] = [];
    let at: number | null = from;
    do {
      const page = await ports.read(at);
      pages.unshift(page);
      at = page.before;
    } while (isAll && at !== null);
    return { messages: pages.flatMap((page) => page.messages), before: at };
  }

  function readBack(isAll: boolean): Promise<boolean> | null {
    if (before === null) return null;
    const asked = resets;
    paging ??= pageBefore(before, isAll).then((page) => {
      if (asked !== resets) return false;
      paging = null;
      hasFailed = false;
      before = page.before;
      ports.show(withPageBefore(ports.transcript(), page.messages), 'earlier');
      return true;
    }, (error: unknown) => {
      if (asked !== resets) return false;
      paging = null;
      hasFailed = true;
      ports.failed(error);
      return false;
    });
    return paging;
  }

  return {
    open,
    holds(event) {
      if (isOpen || (opening === null && isStarting(event))) return false;
      held.push(event);
      void open();
      return true;
    },
    earlier: (asker) => (asker === 'paint' && hasFailed ? null : readBack(false)),
    async whole() {
      const asked = resets;
      await open();
      // Twice when a single page was already on its way.
      while (asked === resets && await readBack(true));
      if (asked !== resets) return false;
      if (endFailure) ports.failed(endFailure.error);
      return endFailure === null && before === null;
    },
    forget() {
      const last = held.reduce(applyEvent, ports.transcript());
      resets++;
      opening = null;
      isOpen = false;
      held = [];
      before = null;
      paging = null;
      hasFailed = false;
      endFailure = null;
      return last;
    },
  };
}
