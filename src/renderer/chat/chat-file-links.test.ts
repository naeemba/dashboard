import { describe, expect, it } from 'vitest';
import type { ChatFile } from '../../shared/app/bridge';
import { doneReport } from '../../shared/workers/done-report';
import { fileParts, reportFolder } from './chat-file-links';

describe('fileParts', () => {
  const files: Record<string, ChatFile> = {
    'src/main/workers/project-brief.ts': { file: '/p/src/main/workers/project-brief.ts', folder: '/p' },
    '/tmp/cg-index.log': { file: '/tmp/cg-index.log', folder: null },
  };
  const found = (path: string): ChatFile | null => files[path] ?? null;

  it('links each path that names a file, with its line, and leaves the rest as text', () => {
    expect(fileParts('See src/main/workers/project-brief.ts:55 and /tmp/cg-index.log.', found)).toEqual([
      'See ',
      { text: 'src/main/workers/project-brief.ts:55', file: '/p/src/main/workers/project-brief.ts', folder: '/p', line: 55 },
      ' and ',
      { text: '/tmp/cg-index.log', file: '/tmp/cg-index.log', folder: null },
      '.',
    ]);
  });

  it('leaves a path that names no file, or one not yet asked about, as plain text', () => {
    expect(fileParts('docs/jobs/decisions.md is gone', found)).toEqual(['docs/jobs/decisions.md is gone']);
    expect(fileParts('src/a.ts', () => undefined)).toEqual(['src/a.ts']);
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
