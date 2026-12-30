import type { SessionStoreEntry } from '@anthropic-ai/claude-agent-sdk';
import { open } from 'node:fs/promises';
import path from 'node:path';
import type { ConversationPage } from '../../shared/app/bridge';
import { isRecord } from '../../shared/app/is-record';
import { parsedJson } from '../app/parsed-json';

// A conversation read off disk a page at a time, the end first; which lines are the conversation stays the
// SDK's to say (chat-decision-25).

const PAGE_BYTES = 2 * 1024 * 1024;

type Message = Record<string, unknown>;

// A stretch of a session's file: its whole lines, and where each ends in the file by the id it holds.
type Stretch = { start: number; entries: Message[]; ends: Map<string, number> };

async function readStretch(file: string, bytes: number, end: number | undefined): Promise<Stretch | null> {
  const handle = await open(file, 'r').catch(() => null);
  if (handle === null) return null;
  try {
    const stop = end ?? (await handle.stat()).size;
    const start = Math.max(0, stop - bytes);
    const buffer = Buffer.alloc(stop - start);
    await handle.read(buffer, 0, buffer.length, start);
    const entries: Message[] = [];
    const ends = new Map<string, number>();
    // A read that began inside the file began inside a line, which is left out.
    let from = start === 0 ? 0 : buffer.indexOf('\n') + 1;
    while (from < buffer.length) {
      const found = buffer.indexOf('\n', from);
      const to = found === -1 ? buffer.length : found + 1;
      const entry = parsedJson(buffer.toString('utf8', from, to));
      // Not one the session is still writing, or a damaged one, which the SDK passes over too.
      if (isRecord(entry)) {
        entries.push(entry);
        if (typeof entry.uuid === 'string') ends.set(entry.uuid, start + to);
      }
      from = to;
    }
    return { start, entries, ends };
  } finally {
    await handle.close();
  }
}

// Whether the stretch goes back to where the conversation starts, which is a line with no parent: its
// first prompt, or its last compaction.
function reachesStart(first: Message | undefined, entries: Message[]): boolean {
  const byId = new Map(entries.map((entry) => [entry.uuid, entry]));
  const walked = new Set<Message>();
  let at = byId.get(first?.uuid);
  while (at && !walked.has(at)) {
    if (at.parentUuid === null) return true;
    walked.add(at);
    at = byId.get(at.parentUuid);
  }
  return false;
}

// Whether a compaction in the stretch kept messages from before it. The SDK would leave them out in silence.
function lacksKept({ entries, ends }: Stretch): boolean {
  return entries.some((entry) => {
    if (entry.subtype !== 'compact_boundary' || !isRecord(entry.compactMetadata)) return false;
    const { preservedMessages, preservedSegment } = entry.compactMetadata;
    const kept: unknown[] = isRecord(preservedMessages) && Array.isArray(preservedMessages.uuids) ? preservedMessages.uuids
      : isRecord(preservedSegment) ? [preservedSegment.headUuid] : [];
    return kept.some((id) => typeof id === 'string' && !ends.has(id));
  });
}

const contentOf = (message: Message): unknown => (isRecord(message.message) ? message.message.content : undefined);
const isToolResult = (message: Message): boolean => {
  const content = contentOf(message);
  return Array.isArray(content) && content.some((block) => isRecord(block) && block.type === 'tool_result');
};

// Where a page can start with no tool call parted from its result: at a prompt, or at the first piece of an
// answer, which Claude gives only once every result before it is in. -1 for nowhere.
export function cleanStart(messages: Message[]): number {
  let answer: unknown;
  return messages.findIndex((message, index) => {
    if (message.type === 'user') return index > 0 && !isToolResult(message);
    const id = isRecord(message.message) ? message.message.id : undefined;
    const isNext = answer !== undefined && id !== answer;
    answer = id;
    return isNext;
  });
}

// The page of `chain`, the conversation as the SDK reads it in the stretch, or null when the stretch is too
// short to hold one. The chain comes with its system lines, as a compaction it starts at is one: the first
// message after that can be one it kept, whose own parent is from before it. `isEnd` is false for a page
// before another, whose stretch ends on the later one's first message, there for the SDK to follow the chain
// back from.
function pageIn(stretch: Stretch, chain: Message[], isEnd: boolean): ConversationPage | null {
  const messages = chain.filter((message) => message.type !== 'system');
  const last = isEnd ? undefined : stretch.entries.at(-1)?.uuid;
  const next = messages.findIndex((message) => message.uuid === last);
  const own = next === -1 ? messages : messages.slice(0, next);
  if (stretch.start === 0) return { messages: own, before: null };
  if (lacksKept(stretch)) return null;
  if (reachesStart(chain[0], stretch.entries)) return { messages: own, before: null };
  const from = cleanStart(own);
  const before = from === -1 ? undefined : stretch.ends.get(String(own[from].uuid));
  return before === undefined ? null : { messages: own.slice(from), before };
}

// The end of the conversation, or with `before`, a page's own, the page ahead of that one. `claude` is Claude
// Code's folder. A stretch that holds no page is read again twice as long, in the end the whole file.
export async function conversationPage(session: string, projectPath: string, claude: string, before?: number, bytes = PAGE_BYTES): Promise<ConversationPage> {
  const { getSessionMessages } = await import('@anthropic-ai/claude-agent-sdk');
  for (let length = bytes; ; length *= 2) {
    const read: { stretch: Stretch | null } = { stretch: null };
    const chain: Message[] = await getSessionMessages(session, {
      dir: projectPath,
      includeSystemMessages: true,
      sessionStore: {
        append: () => Promise.resolve(),
        async load({ projectKey, sessionId }) {
          read.stretch = await readStretch(path.join(claude, 'projects', projectKey, `${sessionId}.jsonl`), length, before);
          return read.stretch && read.stretch.entries as SessionStoreEntry[];
        },
      },
    });
    // Not in the project's own folder, as after a worktree moved: the SDK knows where else to look.
    if (read.stretch === null) {
      if (before !== undefined) throw new Error('the file it was read from is gone.');
      return { messages: await getSessionMessages(session, { dir: projectPath }), before: null };
    }
    const page = pageIn(read.stretch, chain, before === undefined);
    if (page) return page;
  }
}
