import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { mayHaveWorktrees } from './worktree-scan';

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
