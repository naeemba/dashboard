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

  it('finds a path in the first folder that holds it, and answers null for none or a secret', async () => {
    expect(await findChatFiles(['src/a.ts', 'new.ts', 'missing.ts', '.env', 'src'], [worktree, project], '/home/me'))
      .toEqual([
        { file: path.join(project, 'src', 'a.ts'), folder: project }, { file: path.join(worktree, 'new.ts'), folder: worktree }, null, null, null,
      ]);
  });

  it('takes an absolute path as it is', async () => {
    const file = path.join(project, 'src', 'a.ts');
    expect(await findChatFiles([file], [project], '/home/me')).toEqual([{ file, folder: project }]);
    expect(await findChatFiles([file], [worktree], '/home/me')).toEqual([{ file, folder: null }]);
  });

  it('judges a secret from the folder the file is in, not the folders above it', async () => {
    const nested = path.join(temporaryFolder('chat-file-find-parent-'), '.env.d', 'api');
    mkdirSync(path.join(nested, 'src'), { recursive: true });
    writeFileSync(path.join(nested, 'src', 'a.ts'), '');
    expect(await findChatFiles(['src/a.ts'], [nested], '/home/me')).toEqual([{ file: path.join(nested, 'src', 'a.ts'), folder: nested }]);
  });
});
