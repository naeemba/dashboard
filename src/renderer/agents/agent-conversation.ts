import type { ChatContent } from '../../shared/app/bridge';
import { cutOutput, EMPTY_TRANSCRIPT, type ChatEntry, type ChatImage, type ToolResult, type Transcript } from '../../shared/chat/chat-transcript';
import {
  isAtWork, isToolCallRunning, type AccountLimit, type AgentAbilities, type AgentRecord, type Content, type Question, type SessionOption, type SessionState, type StateRecord, type ToolCallRecord,
} from '../../shared/agents/agent-record';
import { isRecord } from '../../shared/app/is-record';
import type { SessionLine } from '../../shared/agents/session-line';

// A session's lines folded into what its screen shows: the conversation as today's chat draws one, and
// beside it what the foot, the menus and the questions need. Fed one line at a time, in order.

export type AgentConversation = {
  // `entries` is a new list once one of them changed, and that one a new object.
  transcript: Transcript;
  // What the agent can do, null until it has opened the session.
  abilities: AgentAbilities | null;
  options: SessionOption[];
  commands: { name: string; description: string }[];
  // Those nobody answered, the oldest first.
  questions: Question[];
  usage: { used: number | null; size: number | null };
  limits: AccountLimit[];
};

type ToolEntry = Extract<ChatEntry, { kind: 'tool' }>;
type Message = Extract<AgentRecord, { kind: 'message' }>;

// Its words so far are kept as one text: putting them together again at each word of a long answer would
// take longer the longer it gets.
type Growing = { key: string; who: Message['who']; text: string; images: ChatImage[]; at: number };

// The part of the conversation that is one session's: the agent's own, or a subagent's, which is drawn
// as the steps of its one entry.
type Thread = {
  entries: ChatEntry[];
  // The message that still grows, which is no entry yet.
  growing: Growing | null;
  // Where the entry of a message or a tool call is, by its kind and id.
  places: Map<string, number>;
  calls: Map<string, ToolCallRecord>;
  // Calls drawn as running.
  running: Set<string>;
  state: SessionState;
  // The entry in the thread above, for a subagent's.
  parent?: { thread: Thread; at: number };
};

const thread = (parent?: Thread['parent']): Thread =>
  ({ entries: [], growing: null, places: new Map(), calls: new Map(), running: new Set(), state: 'unknown', ...(parent && { parent }) });

// ACP's words for why a turn ended, null for one told otherwise or not worth a line. One that is not
// here is shown as the agent said it.
const TURN_ENDS: Record<string, string | null> = {
  end_turn: null,
  'agent-ended': null,
  cancelled: 'Stopped.',
  refusal: 'The agent refused to go on.',
  max_tokens: 'The turn ended: the answer reached the longest one the model gives.',
  max_turn_requests: 'The turn ended: it reached the most steps one turn may have.',
};

// What a call is named when the agent gave it no name, by ACP's word for its kind.
const ACTIONS: Record<string, string> = { read: 'Read', edit: 'Edit', delete: 'Delete', move: 'Move', search: 'Search', execute: 'Run', think: 'Think', fetch: 'Fetch' };

function otherText(content: unknown): string {
  const { type, uri, name, resource } = isRecord(content) ? content : {};
  const place = uri ?? (isRecord(resource) ? resource.uri : undefined);
  return typeof place === 'string' ? `[${typeof name === 'string' ? name : place}](${place})` : `[${String(type)}]`;
}

const textIn = (content: Content): string => (content.type === 'text' ? content.text : content.type === 'other' ? otherText(content.content) : '');
const textOf = (contents: Content[]): string => contents.map(textIn).join('');
const imagesOf = (contents: Content[]): ChatImage[] => contents.flatMap((content) => (content.type === 'image' ? [{ mediaType: content.mimeType, data: content.data }] : []));

// As the queue strip draws one, and as it goes back into the box.
function chatContent(contents: Content[]): ChatContent {
  return contents.map((content) => (content.type === 'image'
    ? { type: 'image', source: { type: 'base64', media_type: content.mimeType, data: content.data } }
    : { type: 'text', text: textIn(content) })) as ChatContent;
}

function messageEntry({ who, text, images, at }: Growing, from?: string | null): ChatEntry | null {
  if (who === 'person') return { kind: 'user', text, images, at };
  if (who === 'thinking') return text.trim() ? { kind: 'event', title: 'Thinking', body: text } : null;
  if (who === 'session') return { kind: 'event', title: from ? `Message from ${from}` : 'Message from another session', body: text, startsTurn: true };
  // Only a person's own message is drawn with its images.
  const shown = images.length > 0 ? `${text}\n\n[${images.length === 1 ? 'an image' : `${images.length} images`}, not shown here]` : text;
  return shown.trim() ? { kind: 'text', text: shown, at } : null;
}

const jsonText = (value: unknown): string => (typeof value === 'string' ? value : JSON.stringify(value, null, 2));
const isBadEnd = (stopped: string | undefined): boolean => stopped !== undefined && stopped !== 'end_turn';

export function agentConversation() {
  let transcript: Transcript = EMPTY_TRANSCRIPT;
  let abilities: AgentAbilities | null = null;
  // Opened, and nothing has said since that it is over.
  let isUp = false;
  // The agent's own session, null until it has opened it.
  let own: string | null = null;
  let options: SessionOption[] = [];
  let commands: AgentConversation['commands'] = [];
  let usage: AgentConversation['usage'] = { used: null, size: null };
  let limits: AccountLimit[] = [];
  const questions = new Map<string, Question>();
  // What each terminal has printed.
  const terminals = new Map<string, string>();
  const main = thread();
  // The entries as they were last read, null once one of them changed.
  let drawn: ChatEntry[] | null = null;
  const children = new Map<string, Thread>();

  function put(into: Thread, entry: ChatEntry, key?: string): void {
    settleMessage(into);
    if (key !== undefined) into.places.set(key, into.entries.length);
    into.entries.push(entry);
    changed(into);
  }

  function replace(into: Thread, at: number, entry: ChatEntry): void {
    into.entries[at] = entry;
    changed(into);
  }

  // A subagent's entry is another object once a step of it is.
  function changed({ parent, entries }: Thread): void {
    if (parent === undefined) {
      drawn = null;
      return;
    }
    const entry = parent.thread.entries[parent.at] as ToolEntry;
    replace(parent.thread, parent.at, { ...entry, steps: entries.slice() });
  }

  // The entry of a subagent, over or at work again. Its end can be told by its parent or by itself, or by neither.
  function endEntry({ parent }: Thread, result: ToolResult | null): void {
    if (parent === undefined) return;
    const entry = parent.thread.entries[parent.at] as ToolEntry;
    if ((entry.result === null) !== (result === null)) replace(parent.thread, parent.at, { ...entry, result });
  }

  const note = (into: Thread, text: string): void => put(into, { kind: 'notice', text });

  // The growing message is whole: whatever comes next stands under it.
  function settleMessage(into: Thread, from?: string | null): void {
    const { growing } = into;
    if (growing === null) return;
    into.growing = null;
    if (into === main) transcript = { ...transcript, live: '', thinking: false };
    const entry = messageEntry(growing, from);
    if (entry !== null) put(into, entry, growing.key);
  }

  function message(into: Thread, record: Message, at: number): void {
    // Its entry has what a subagent was asked, and a step has no room for its thoughts.
    if (into !== main && record.who !== 'agent') return;
    const { who, content, append = [] } = record;
    const key = `${who}:${record.id}`;
    const place = into.places.get(key);
    if (place !== undefined) {
      const before = into.entries[place];
      const after = (text: string): string => (content === undefined ? text : '') + textOf([...(content ?? []), ...append]);
      if (before.kind === 'user' || before.kind === 'text') replace(into, place, { ...before, text: after(before.text) });
      if (before.kind === 'event') replace(into, place, { ...before, body: after(before.body) });
      return;
    }
    if (into.growing?.key !== key) settleMessage(into);
    const added = textOf(append);
    const growing: Growing = into.growing ?? { key, who, text: '', images: [], at };
    if (content !== undefined) Object.assign(growing, { text: textOf(content), images: imagesOf(content) });
    growing.text += added;
    growing.images.push(...imagesOf(append));
    into.growing = growing;
    // These two are whole as they are said.
    if (who === 'person' || who === 'session') return settleMessage(into, record.from);
    transcript = { ...transcript, streamed: transcript.streamed + added.length };
    if (into === main) transcript = { ...transcript, thinking: who === 'thinking', live: who === 'agent' ? growing.text : '' };
  }

  function resultOf(call: ToolCallRecord, wasCut: boolean): ToolResult {
    const content = call.content ?? [];
    const said = content.map((part) => {
      if (part.type === 'terminal') return terminals.get(part.id) ?? '';
      return part.type === 'file-change' || part.type === 'session' ? '' : textIn(part);
    }).filter(Boolean).join('\n');
    const images = content.flatMap((part) => (part.type === 'image' ? imagesOf([part]) : []));
    // What the agent's tool gave back, when the agent made nothing of it to show.
    const isShown = said !== '' || images.length > 0 || call.output == null || content.some((part) => part.type === 'file-change');
    return { text: cutOutput(isShown ? said : jsonText(call.output)), images, isError: wasCut || call.status === 'failed' || call.status === 'cancelled' };
  }

  // `end` once no more word of it will come: it stopped by itself, or it was cut off.
  function drawCall(into: Thread, call: ToolCallRecord, end?: 'over' | 'cut'): void {
    const isRunning = end === undefined && isToolCallRunning(call.status, into.state === 'idle' ? 'idle' : 'running');
    if (isRunning) into.running.add(call.id);
    else into.running.delete(call.id);
    const changes = (call.content ?? []).flatMap((part) => (part.type === 'file-change' ? [part] : []));
    const { input } = call;
    const entry: ToolEntry = {
      kind: 'tool', id: call.id, name: call.name ?? ACTIONS[call.action ?? ''] ?? 'Tool', about: call.title ?? '',
      input: isRecord(input) ? input : {},
      result: isRunning ? null : resultOf(call, end === 'cut'), ...(changes.length > 0 && { changes }),
    };
    const key = `call:${call.id}`;
    const at = into.places.get(key);
    if (at === undefined) put(into, entry, key);
    else replace(into, at, entry);
  }

  function toolCall(into: Thread, { append = [], ...record }: ToolCallRecord): void {
    const before = into.calls.get(record.id);
    const said = Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined));
    const call = { ...before, ...said } as ToolCallRecord;
    call.content = [...(call.content ?? []), ...append];
    into.calls.set(call.id, call);
    drawCall(into, call);
  }

  function terminal({ id, output, append = '' }: Extract<AgentRecord, { kind: 'terminal' }>): void {
    terminals.set(id, (output ?? terminals.get(id) ?? '') + append);
    // A call that is over is drawn again with what came since. One that runs shows it at its end.
    for (const into of [main, ...children.values()]) {
      for (const call of into.calls.values()) {
        if (!into.running.has(call.id) && call.content?.some((part) => part.type === 'terminal' && part.id === id)) drawCall(into, call);
      }
    }
  }

  function endCalls(into: Thread, end: 'over' | 'cut'): void {
    for (const id of [...into.running]) {
      const call = into.calls.get(id);
      if (call !== undefined) drawCall(into, call, end);
    }
  }

  function state(into: Thread, record: StateRecord, at: number): void {
    const { stopped, error } = record;
    into.state = record.state;
    if (isAtWork(record.state)) {
      if (into === main && !transcript.busy) transcript = { ...transcript, busy: true, started: at, streamed: 0 };
      endEntry(into, null);
      return;
    }
    settleMessage(into);
    endCalls(into, isBadEnd(stopped) ? 'cut' : 'over');
    if (record.state === 'idle') endEntry(into, { text: error ?? '', images: [], isError: error !== undefined || isBadEnd(stopped) });
    if (into !== main) return;
    transcript = { ...transcript, busy: false, started: null };
    if (stopped === undefined || stopped === 'agent-ended') return;
    const end = error ?? (stopped in TURN_ENDS ? TURN_ENDS[stopped] : `The turn ended: ${stopped}`);
    if (end !== null) note(main, end);
  }

  function child(into: Thread, record: Extract<AgentRecord, { kind: 'child' }>): void {
    let own = children.get(record.id);
    if (own === undefined) {
      put(into, { kind: 'tool', id: record.id, name: 'Agent', input: {}, result: null, about: '', steps: [] });
      own = thread({ thread: into, at: into.entries.length - 1 });
      children.set(record.id, own);
    }
    if (record.state != null) state(own, { kind: 'state', state: record.state, stopped: record.stopped }, 0);
    const { parent } = own;
    if (parent === undefined) return;
    const entry = parent.thread.entries[parent.at] as ToolEntry;
    const isOver = record.state === undefined ? entry.result !== null : record.state === 'idle';
    replace(parent.thread, parent.at, {
      ...entry,
      about: record.title ?? entry.about,
      input: record.description == null ? entry.input : { description: record.description },
      result: isOver ? { text: record.error ?? entry.result?.text ?? '', images: [], isError: record.error !== undefined || isBadEnd(record.stopped) } : null,
    });
  }

  // Drawn as a checklist, ticked off in place while nothing came after it.
  function plan(into: Thread, record: Extract<AgentRecord, { kind: 'plan' }>): void {
    if ('text' in record) return put(into, { kind: 'event', title: 'Plan', body: record.text });
    if (!('entries' in record)) return;
    const todos = record.entries.map(({ text, status }) => ({ content: text, status }));
    const entry: ToolEntry = { kind: 'tool', id: record.id, name: 'Plan', input: { todos }, result: { text: '', images: [], isError: false } };
    settleMessage(into);
    const last = into.entries.at(-1);
    if (last?.kind === 'tool' && last.name === 'Plan') replace(into, into.entries.length - 1, entry);
    else put(into, entry);
  }

  function held(record: Extract<AgentRecord, { kind: 'held' }>): void {
    const others = transcript.queued.filter(({ id }) => id !== record.id);
    transcript = { ...transcript, queued: 'content' in record ? [...others, { id: record.id, content: chatContent(record.content) }] : others };
  }

  function take(into: Thread, record: AgentRecord, at: number): void {
    switch (record.kind) {
      case 'message': return message(into, record, at);
      case 'tool-call': return toolCall(into, record);
      case 'terminal': return terminal(record);
      case 'plan': return plan(into, record);
      case 'state': return state(into, record, at);
      case 'child': return child(into, record);
      case 'held': return held(record);
      case 'question':
        settleMessage(into);
        if ('asks' in record) questions.set(record.id, record);
        else questions.delete(record.id);
        return;
      case 'usage':
        if (into === main) usage = { used: record.used === undefined ? usage.used : record.used, size: record.size === undefined ? usage.size : record.size };
        return;
      case 'quota':
        ({ limits } = record);
        return;
      case 'notice': return note(into, [record.title, record.description].filter(Boolean).join('\n\n'));
      case 'details':
        if (into !== main) return;
        options = record.options ?? options;
        commands = record.commands ?? commands;
        return;
      default: // `cursor`, `history-end` and `extra` are nothing a person reads here.
    }
  }

  // One of a session that nobody has introduced is no word of the agent's own. Its question is asked all the
  // same: unseen, it would hold the agent up for ever.
  function event({ session, record, time }: Extract<SessionLine, { kind: 'event' }>): void {
    const child = children.get(session ?? '');
    const isOwn = session === null || own === null || session === own;
    if (child !== undefined || isOwn || record.kind === 'question') take(child ?? main, record, Date.parse(time));
  }

  // The agent is gone, whatever it was doing.
  function end(): void {
    isUp = false;
    for (const into of [main, ...children.values()]) {
      settleMessage(into);
      endCalls(into, 'cut');
      into.state = 'idle';
      endEntry(into, { text: '', images: [], isError: true });
    }
    for (const { content } of transcript.queued) {
      const said = typeof content === 'string' ? content : content.map((part) => (part.type === 'text' ? part.text : '[image]')).join(' ');
      note(main, `This message was not sent:\n\n${said}`);
    }
    transcript = { ...transcript, queued: [], busy: false, started: null };
  }

  function closed({ reason, detail }: Extract<SessionLine, { kind: 'closed' }>): void {
    const before = main.entries.at(-1);
    end();
    if (reason !== 'question') questions.clear();
    if (reason === 'stopped') note(main, 'The agent was stopped. A message starts it again.');
    if (reason === 'time-limit') note(main, 'The agent was stopped: its turn went on for too long with Dashboard closed.');
    if (reason === 'could-not-start') note(main, `The agent did not start: ${detail ?? 'it gave no reason'}`);
    // The connection says it as well, when it sees it first.
    const isSaid = before?.kind === 'notice' && before.text.startsWith('The agent ended');
    if (reason === 'agent-ended' && !isSaid) note(main, `The agent ended\n\n${detail ?? ''}`.trim());
  }

  // Its runner went without a last line, so the records alone know that it is over.
  function interrupted(): void {
    const wasBusy = transcript.busy;
    // A subagent can work on after the turn.
    end();
    if (wasBusy) note(main, 'The agent was cut off in the middle of its turn. A message starts it again.');
  }

  return {
    take(line: SessionLine): void {
      if (line.kind === 'closed') closed(line);
      if (line.kind === 'event') event(line);
      if (line.kind !== 'opened') return;
      // The records say that a session was interrupted only until it goes on.
      if (isUp) interrupted();
      isUp = true;
      own = line.session;
      abilities = line.abilities ?? null;
      questions.clear();
    },
    interrupted,
    isUp: () => isUp,
    read(): AgentConversation {
      drawn ??= main.entries.slice();
      return { transcript: { ...transcript, entries: drawn }, abilities, options, commands, usage, limits, questions: [...questions.values()] };
    },
  };
}
