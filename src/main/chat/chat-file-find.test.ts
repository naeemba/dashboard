import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { findChatFiles, isSecretFile } from './chat-file-find';
import { temporaryFolder } from '../testing/temporary-folder';

describe('isSecretFile', () => {
  it('refuses .env files and credentials, and nothing else', () => {
    expect(isSecretFile('/p/.env')).toBe(true);
    expect(isSecretFile('/p/.env.local')).toBe(true);
    expect(isSecretFile('/home/me/.claude/.credentials.json')).toBe(true);
    expect(isSecretFile('/p/src/environment.ts')).toBe(false);
    expect(isSecretFile('/p/.dashboard/board.json')).toBe(false);
  });
});

describe('findChatFiles', () => {
  const project = temporaryFolder('chat-file-find-');
  const worktree = temporaryFolder('chat-file-find-tree-');
  mkdirSync(path.join(project, 'src'));
  writeFileSync(path.join(project, 'src', 'a.ts'), '');
  writeFileSync(path.join(worktree, 'new.ts'), '');
  writeFileSync(path.join(project, '.env'), 'SECRET=1');

  it('finds a path in the first folder that holds it, and answers null for none or a secret', async () => {
    expect(await findChatFiles(['src/a.ts', 'new.ts', 'missing.ts', '.env', 'src'], [worktree, project], '/home/me'))
      .toEqual([path.join(project, 'src', 'a.ts'), path.join(worktree, 'new.ts'), null, null, null]);
  });

  it('takes an absolute path as it is', async () => {
    const file = path.join(project, 'src', 'a.ts');
    expect(await findChatFiles([file], [undefined], '/home/me')).toEqual([file]);
  });
});
