import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { conversationPage } from './conversation-pages';

type Line = Record<string, unknown> & { uuid: string };

const SESSION = '11111111-1111-4111-8111-111111111111';
const idOf = (index: number): string => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
const line = (index: number, type: 'user' | 'assistant', message: Record<string, unknown>): Line => ({
  type, uuid: idOf(index), parentUuid: index === 0 ? null : idOf(index - 1), sessionId: SESSION, isSidechain: false,
  timestamp: new Date(Date.UTC(2026, 11, 1) + index * 1000).toISOString(), message: { role: type, ...message },
});

// A turn is four lines: a prompt, a tool call, its result, and the answer.
const turn = (number: number): Line[] => {
  const at = number * 4;
  return [
    line(at, 'user', { content: `prompt ${number}` }),
    line(at + 1, 'assistant', { id: `call-${number}`, content: [{ type: 'tool_use', id: `tool-${number}`, name: 'Bash', input: {} }] }),
    line(at + 2, 'user', { content: [{ type: 'tool_result', tool_use_id: `tool-${number}`, content: 'é'.repeat(100) }] }),
    line(at + 3, 'assistant', { id: `answer-${number}`, content: [{ type: 'text', text: `answer ${number}` }] }),
  ];
};
const turns = (count: number): Line[] => Array.from({ length: count }, (_, number) => turn(number)).flat();

// Saves the lines as Claude Code does, and answers a read of them, a page of about `bytes` at a time.
function saved(lines: Line[]) {
  const root = realpathSync(temporaryFolder('conversation-pages-'));
  const project = path.join(root, 'project');
  const claude = path.join(root, 'claude');
  const folder = path.join(claude, 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'));
  mkdirSync(project);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, `${SESSION}.jsonl`), lines.map((each) => `${JSON.stringify(each)}\n`).join(''));
  return (bytes: number, before?: number) => conversationPage(SESSION, project, claude, before, bytes);
}

async function allPages(read: ReturnType<typeof saved>, bytes: number): Promise<Record<string, unknown>[][]> {
  const pages: Record<string, unknown>[][] = [];
  let before: number | undefined;
  do {
    const page = await read(bytes, before);
    pages.unshift(page.messages);
    before = page.before ?? undefined;
  } while (before !== undefined);
  return pages;
}

const ids = (messages: Record<string, unknown>[]): unknown[] => messages.map((message) => message.uuid);

describe('conversationPage', () => {
  it('reads a short conversation whole, with nothing before it', async () => {
    const lines = turns(2);
    const page = await saved(lines)(1024 * 1024);
    expect(ids(page.messages)).toEqual(ids(lines));
    expect(page.before).toBeNull();
  });

  it('reads only the end of a long one', async () => {
    const lines = turns(20);
    const page = await saved(lines)(4000);
    expect(page.messages.length).toBeGreaterThan(0);
    expect(page.messages.length).toBeLessThan(lines.length / 2);
    expect(ids(page.messages)).toEqual(ids(lines.slice(-page.messages.length)));
    expect(page.before).not.toBeNull();
  });

  // 300 bytes is less than a line, so a page has to be read again longer.
  it.each([300, 1500, 4000])('gives every message once, in order, over pages of %i bytes', async (bytes) => {
    const lines = turns(20);
    const pages = await allPages(saved(lines), bytes);
    expect(pages.length).toBeGreaterThan(1);
    expect(ids(pages.flat())).toEqual(ids(lines));
  });

  it('never parts a tool call from its result', async () => {
    const pages = await allPages(saved(turns(20)), 1500);
    for (const page of pages) {
      const text = JSON.stringify(page);
      const called = [...text.matchAll(/"id":"(tool-\d+)"/g)].map((match) => match[1]);
      const answered = [...text.matchAll(/"tool_use_id":"(tool-\d+)"/g)].map((match) => match[1]);
      expect(answered).toEqual(called);
    }
  });

  it('keeps the messages a compaction kept from before it', async () => {
    const lines = turns(20);
    const kept = lines.slice(36, 40);
    const boundary: Line = {
      uuid: idOf(40), type: 'system', subtype: 'compact_boundary', parentUuid: null, sessionId: SESSION, isSidechain: false,
      timestamp: lines[40].timestamp, content: 'Conversation compacted',
      compactMetadata: { trigger: 'auto', preTokens: 1, preservedMessages: { anchorUuid: idOf(40), uuids: ids(kept) } },
    };
    const after = lines.slice(41);
    const pages = await allPages(saved([...lines.slice(0, 40), boundary, ...after]), 1500);
    expect(ids(pages.flat())).toEqual(expect.arrayContaining(ids([...kept, ...after])));
  });
});
