import { execFileSync } from 'node:child_process';
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useGitTestEnvironment } from '../board/create-task-git-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { conversationPage } from './conversation-pages';

useGitTestEnvironment();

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

// Saves the lines as Claude Code does, with `unfinished` as a last one it is still writing.
function save(lines: Line[], unfinished = '') {
  // Git's own name for it: a Windows temporary folder can be a short one (`RUNNER~1`), which git spells out.
  const root = realpathSync.native(temporaryFolder('conversation-pages-'));
  const project = path.join(root, 'project');
  const claude = path.join(root, 'claude');
  const folder = path.join(claude, 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'));
  mkdirSync(project);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, `${SESSION}.jsonl`), lines.map((each) => `${JSON.stringify(each)}\n`).join('') + unfinished);
  return { root, project, claude };
}

// Answers a read of the saved lines, a page of about `bytes` at a time.
function saved(lines: Line[], unfinished?: string) {
  const { project, claude } = save(lines, unfinished);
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

const range = (from: number, to: number): number[] => Array.from({ length: to - from }, (_, index) => from + index);
const ids = (messages: Record<string, unknown>[]): unknown[] => messages.map((message) => message.uuid);

describe('conversationPage', () => {
  afterEach(() => vi.unstubAllEnvs());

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

  // The kept messages are linked after the anchor: the summary, or the compaction itself.
  it.each([
    { kept: 'the end', anchor: 41, expected: [41, ...range(28, 40), ...range(44, 80)] },
    { kept: 'the start', anchor: 40, expected: [...range(28, 40), 41, ...range(44, 80)] },
    { kept: 'nothing', anchor: null, expected: [41, ...range(44, 80)] },
  ])('goes back to a compaction that kept $kept, and no further', async ({ anchor, expected }) => {
    const lines = turns(20);
    const boundary: Line = {
      uuid: idOf(40), type: 'system', subtype: 'compact_boundary', parentUuid: null, sessionId: SESSION, isSidechain: false,
      timestamp: lines[40].timestamp, content: 'Conversation compacted',
      compactMetadata: {
        trigger: 'auto', preTokens: 1,
        ...(anchor !== null && { preservedMessages: { anchorUuid: idOf(anchor), uuids: range(28, 40).map(idOf) } }),
      },
    };
    const summary: Line = { ...line(41, 'user', { content: 'what was said' }), isCompactSummary: true };
    const next: Line = { ...lines[44], parentUuid: summary.uuid };
    const pages = await allPages(saved([...lines.slice(0, 40), boundary, summary, next, ...lines.slice(45)]), 1500);
    expect(ids(pages.flat())).toEqual(expected.map(idOf));
  });

  it('leaves out a last line the session is still writing', async () => {
    const lines = turns(20);
    const unfinished = JSON.stringify(line(80, 'user', { content: 'prompt 20' })).slice(0, 150);
    expect(ids((await allPages(saved(lines, unfinished), 1500)).flat())).toEqual(ids(lines));
  });

  it('reads a conversation saved under another worktree of the project', async () => {
    const lines = turns(2);
    const { root, project, claude } = save(lines);
    const worktree = path.join(root, 'worktree');
    const git = (...parts: string[]) => execFileSync('git', parts, { cwd: project });
    git('init', '-q');
    git('commit', '-q', '--allow-empty', '-m', 'start');
    git('worktree', 'add', '-q', worktree);
    vi.stubEnv('CLAUDE_CONFIG_DIR', claude);
    const page = await conversationPage(SESSION, worktree, claude);
    expect(ids(page.messages)).toEqual(ids(lines));
    expect(page.before).toBeNull();
  });

  it('fails on an earlier page whose file is gone, rather than calling it the start', async () => {
    const folder = temporaryFolder('conversation-pages-');
    await expect(conversationPage(SESSION, folder, folder, 4000)).rejects.toThrow();
  });
});
