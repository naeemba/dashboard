import { describe, expect, it } from 'vitest';
import type { ChatFile } from '../../shared/app/bridge';
import { doneReport } from '../../shared/workers/done-report';
import { fileLinksIn } from '../nvim/file-links';
import { callDone, fileParts, reportFolder } from './chat-file-links';

describe('fileParts', () => {
  const files: Record<string, ChatFile> = {
    'src/main/workers/project-brief.ts': { file: '/p/src/main/workers/project-brief.ts', folder: '/p' },
    '/tmp/cg-index.log': { file: '/tmp/cg-index.log', folder: null },
  };
  const known = (path: string): ChatFile | null => files[path] ?? null;
  const parts = (text: string, found: (path: string) => ChatFile | null | undefined = known) => fileParts(text, fileLinksIn(text), found);

  it('links each path that names a file and leaves the rest as text', () => {
    expect(parts('See src/main/workers/project-brief.ts:55 and /tmp/cg-index.log.')).toEqual([
      'See ',
      { text: 'src/main/workers/project-brief.ts:55', file: '/p/src/main/workers/project-brief.ts', folder: '/p', line: 55 },
      ' and ',
      { text: '/tmp/cg-index.log', file: '/tmp/cg-index.log', folder: null },
      '.',
    ]);
  });

  it('leaves a path that names no file, or one not yet asked about, as plain text', () => {
    expect(parts('docs/jobs/decisions.md is gone')).toEqual(['docs/jobs/decisions.md is gone']);
    expect(parts('src/a.ts', () => undefined)).toEqual(['src/a.ts']);
  });
});

describe('reportFolder', () => {
  const row = '3:2\tapi-terminal-2\tidle\t/work/api.worktrees/fix';

  it('reads a finished report\'s worktree from its row', () => {
    const text = doneReport('api-terminal-2', '3:2', row, false, 'Changed src/a.ts.');
    expect(reportFolder({ kind: 'notice', text })).toBe('/work/api.worktrees/fix');
  });

  it('answers null for any other entry', () => {
    expect(reportFolder({ kind: 'notice', text: 'Stopped.' })).toBeNull();
    expect(reportFolder(undefined)).toBeNull();
  });
});

describe('callDone', () => {
  it('is true only for a call drawn with its result', () => {
    const call = { kind: 'tool' as const, id: 't1', name: 'Write', input: { file_path: '/p/a.md' }, result: null };
    expect(callDone(call)).toBe(false);
    expect(callDone({ ...call, result: { text: '', images: [], isError: false } })).toBe(true);
    expect(callDone({ kind: 'notice', text: 'Stopped.' })).toBe(false);
    expect(callDone(undefined)).toBe(false);
  });
});
