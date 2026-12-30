import { chmodSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { realPath } from '../app/real-path';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesOnly } from '../testing/windows-skips';
import { mayHaveWorktrees, scanWorktrees } from './worktree-scan';

// A real repository: what is pinned is where git keeps its worktrees, and that it clears that away.
useGitTestEnvironment();

it('asks git for worktrees only where there may be some', () => {
  const folder = temporaryFolder('worktree-scan-');
  const repository = join(folder, 'repository');
  const worktree = join(folder, 'worktree');
  const inside = join(repository, 'packages');
  mkdirSync(inside, { recursive: true });
  git(repository, 'init', '-q');
  git(repository, 'commit', '-q', '--allow-empty', '-m', 'first');
  expect(mayHaveWorktrees(repository)).toBe(false);
  expect(mayHaveWorktrees(inside)).toBe(true);

  git(repository, 'worktree', 'add', '-q', worktree);
  expect(mayHaveWorktrees(repository)).toBe(true);
  expect(mayHaveWorktrees(worktree)).toBe(true);

  git(repository, 'worktree', 'remove', worktree);
  expect(mayHaveWorktrees(repository)).toBe(false);
});

posixModesOnly('lists the worktrees of a project beside one whose folder cannot be read', async () => {
  const folder = realPath(temporaryFolder('worktree-scan-'));
  const repository = join(folder, 'repository');
  const worktree = join(folder, 'worktree');
  const closed = join(folder, 'closed');
  mkdirSync(repository);
  mkdirSync(closed);
  git(repository, 'init', '-q');
  git(repository, 'commit', '-q', '--allow-empty', '-m', 'first');
  git(repository, 'worktree', 'add', '-q', worktree);
  chmodSync(closed, 0);
  try {
    const scanned = await scanWorktrees([closed, repository], []);
    expect(scanned.map(({ worktreePath }) => worktreePath)).toEqual([worktree]);
  } finally {
    chmodSync(closed, 0o755);
  }
});
