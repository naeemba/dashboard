import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { isLinkedWorktree, onProjectBoard, worktreeCheckoutOf } from './linked-worktree';
import { worktreeRoots } from '../ship/worktree-roots';

function folderWithGit(git: string | null, folder = temporaryFolder('linked-worktree-')): string {
  mkdirSync(folder, { recursive: true });
  if (git === null) mkdirSync(join(folder, '.git'));
  else writeFileSync(join(folder, '.git'), git);
  return folder;
}

describe('isLinkedWorktree', () => {
  it('is a folder in its checkout\'s worktrees folder whose .git file points into that checkout', () => {
    const work = temporaryFolder('linked-worktree-');
    mkdirSync(join(work, 'api'));
    const folder = folderWithGit(`gitdir: ${join(work, 'api', '.git', 'worktrees', 'card-1')}\n`, join(work, 'api.worktrees', 'card-1'));
    expect(isLinkedWorktree(folder)).toBe(true);
  });

  it('resolves a relative gitdir against the folder, not the current directory', () => {
    const work = temporaryFolder('linked-worktree-');
    mkdirSync(join(work, 'api'));
    const folder = folderWithGit('gitdir: ../../api/.git/worktrees/card-1\n', join(work, 'api.worktrees', 'card-1'));
    expect(isLinkedWorktree(folder)).toBe(true);
  });

  it('is not a project\'s own checkout, a submodule, or a folder with no .git', () => {
    expect(isLinkedWorktree(folderWithGit(null))).toBe(false);
    expect(isLinkedWorktree(folderWithGit('gitdir: ../.git/modules/vendor\n'))).toBe(false);
    expect(isLinkedWorktree(temporaryFolder('linked-worktree-'))).toBe(false);
  });

  it('is not a bare repository\'s checkout, which is a project of its own', () => {
    expect(isLinkedWorktree(folderWithGit('gitdir: /work/app.git/worktrees/app\n'))).toBe(false);
  });

  // A project whose projects.yaml says `worktrees: .worktrees`: its new worktrees are inside it, and the
  // ones made beside it before are still its own.
  it('is a folder in the project\'s own worktrees folder, or beside it where the older ones stay', () => {
    const work = temporaryFolder('linked-worktree-');
    const api = join(work, 'api');
    mkdirSync(api);
    const rootsOf = (checkout: string): string[] => worktreeRoots(checkout, '.worktrees');
    const inside = folderWithGit('gitdir: ../../.git/worktrees/card-2\n', join(api, '.worktrees', 'card-2'));
    const beside = folderWithGit(`gitdir: ${join(api, '.git', 'worktrees', 'card-1')}\n`, join(work, 'api.worktrees', 'card-1'));
    expect(isLinkedWorktree(inside, rootsOf)).toBe(true);
    expect(isLinkedWorktree(beside, rootsOf)).toBe(true);
    expect(isLinkedWorktree(inside, (checkout) => worktreeRoots(checkout))).toBe(false);
  });

  it('is not a worktree made by hand outside the checkout\'s worktrees folder', () => {
    const work = temporaryFolder('linked-worktree-');
    mkdirSync(join(work, 'api'));
    expect(isLinkedWorktree(folderWithGit(`gitdir: ${join(work, 'api', '.git', 'worktrees', 'side')}\n`, join(work, 'side')))).toBe(false);
  });
});

describe('worktreeCheckoutOf', () => {
  it('names the checkout of a worktree wherever it sits, and none for a checkout or a submodule', () => {
    const work = temporaryFolder('linked-worktree-');
    const nested = folderWithGit('gitdir: ../../../.git/worktrees/x\n', join(work, 'api', '.claude', 'worktrees', 'x'));
    expect(worktreeCheckoutOf(nested)).toBe(join(work, 'api'));
    expect(worktreeCheckoutOf(folderWithGit(null))).toBeUndefined();
    expect(worktreeCheckoutOf(folderWithGit('gitdir: ../.git/modules/vendor\n'))).toBeUndefined();
  });
});

describe('onProjectBoard', () => {
  it('is the checkout run from itself, not from one of its worktrees, and never a worktree\'s own board', () => {
    const work = temporaryFolder('linked-worktree-');
    const checkout = folderWithGit(null, join(work, 'api'));
    const worktree = folderWithGit(`gitdir: ${join(checkout, '.git', 'worktrees', 'card-1')}\n`, join(work, 'api.worktrees', 'card-1'));
    mkdirSync(join(worktree, 'src'));
    expect(onProjectBoard(checkout, checkout)).toBe(true);
    expect(onProjectBoard(checkout, join(worktree, 'src'))).toBe(false);
    expect(onProjectBoard(worktree, worktree)).toBe(false);
  });

  it('is not the checkout named with a trailing slash or through a symlink, run from its worktree', () => {
    const work = temporaryFolder('linked-worktree-');
    const checkout = folderWithGit(null, join(work, 'api'));
    const worktree = folderWithGit(`gitdir: ${join(checkout, '.git', 'worktrees', 'card-1')}\n`, join(work, 'api.worktrees', 'card-1'));
    const linked = join(temporaryFolder('linked-worktree-'), 'work');
    symlinkSync(work, linked);
    expect(onProjectBoard(`${checkout}/`, worktree)).toBe(false);
    expect(onProjectBoard(join(linked, 'api'), worktree)).toBe(false);
  });
});
