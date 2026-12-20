import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { findChatFiles } from './chat-file-find';
import { temporaryFolder } from '../testing/temporary-folder';

describe('findChatFiles', () => {
  const project = temporaryFolder('chat-file-find-');
  const worktree = temporaryFolder('chat-file-find-tree-');
  mkdirSync(path.join(project, 'src'));
  writeFileSync(path.join(project, 'src', 'a.ts'), '');
  writeFileSync(path.join(worktree, 'new.ts'), '');
  writeFileSync(path.join(project, '.env'), 'SECRET=1');

  it('finds a path in the first folder that holds it, a .env included, and answers null for none or a folder', async () => {
    expect(await findChatFiles(['src/a.ts', 'new.ts', 'missing.ts', '.env', 'src'], [worktree, project], '/home/me'))
      .toEqual([{ file: path.join(project, 'src', 'a.ts') }, { file: path.join(worktree, 'new.ts') }, null, { file: path.join(project, '.env') }, null]);
  });

  it('takes an absolute path as it is, in none of the folders too', async () => {
    const file = path.join(project, 'src', 'a.ts');
    expect(await findChatFiles([file], [worktree], '/home/me')).toEqual([{ file }]);
  });
});
