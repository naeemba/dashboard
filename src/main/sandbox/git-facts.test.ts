import { spawnSync } from 'node:child_process';
import { mkdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsOnly } from '../testing/windows-skips';
import { isRecordedWorktree, readGitFacts } from './git-facts';

useGitTestEnvironment();

function repository(): string {
  const top = path.join(temporaryFolder('git-facts-'), 'project');
  git(path.dirname(top), 'init', '--quiet', '-b', 'main', top);
  mkdirSync(path.join(top, 'tracked'));
  writeFileSync(path.join(top, 'tracked/pre-commit'), '');
  writeFileSync(path.join(top, '.gitignore'), '/ignored\n');
  git(top, 'add', '.');
  git(top, 'commit', '--quiet', '-m', 'start');
  // Git's own name for it: a Windows temporary folder can be a short one (`RUNNER~1`), which git spells out.
  return path.normalize(git(top, 'rev-parse', '--show-toplevel'));
}
const facts = (folder: string) => readGitFacts(folder, { withSubmodules: true });

describe('what git keeps where', () => {
  it('is read from any folder of the repository', async () => {
    const top = repository();
    git(top, 'remote', 'add', 'origin', 'nowhere');
    const shared = path.join(top, '.git');
    expect(await facts(path.join(top, 'tracked'))).toEqual({ top, shared, own: shared, isPointerLink: false, remotes: ['origin'], submodules: [], unseenHooksFolders: [] });
  });

  it('tells a `.git` that is a link', async () => {
    const top = repository();
    const apart = path.join(path.dirname(top), 'apart.git');
    renameSync(path.join(top, '.git'), apart);
    symlinkSync(apart, path.join(top, '.git'), 'junction');
    expect((await facts(top))?.isPointerLink).toBe(true);
  });

  it('is nothing outside a repository, and a failure in a broken one', async () => {
    const folder = temporaryFolder('git-facts-none-');
    expect(await facts(folder)).toBeNull();
    writeFileSync(path.join(folder, '.git'), 'gitdir: gone\n');
    await expect(facts(folder)).rejects.toThrow();
  });

  it('names a hooks folder only where no git status shows a change in it', async () => {
    const top = repository();
    mkdirSync(path.join(top, 'ignored'));
    const elsewhere = path.join(path.dirname(top), 'elsewhere');
    const seen = async (hooksPath: string): Promise<string[]> => {
      git(top, 'config', 'core.hooksPath', hooksPath);
      return (await facts(top))?.unseenHooksFolders ?? [];
    };
    expect(await seen('ignored')).toEqual([path.join(top, 'ignored')]);
    expect(await seen('missing')).toEqual([path.join(top, 'missing')]);
    expect(await seen('.git/custom')).toEqual([path.join(top, '.git/custom')]);
    expect(await seen(elsewhere)).toEqual([elsewhere]);
    expect(await seen('tracked')).toEqual([]);
    expect(await seen('.')).toEqual([]);
  });

  it('knows a linked worktree by the record the repository keeps, relative or not', async () => {
    const top = repository();
    const recorded = async (folder: string): Promise<boolean> => {
      const found = await facts(folder);
      return found !== null && isRecordedWorktree(folder, found);
    };
    const [one, two] = ['one', 'two'].map((name) => path.join(path.dirname(top), name));
    git(top, 'worktree', 'add', '--quiet', '-b', 'one', one);
    git(top, 'worktree', 'add', '--quiet', '-b', 'two', two);
    expect(await recorded(top)).toBe(false);
    expect(await recorded(one)).toBe(true);
    const record = path.join(top, '.git/worktrees/one/gitdir');
    writeFileSync(record, `${path.relative(path.dirname(record), path.join(one, '.git'))}\n`);
    expect(await recorded(one)).toBe(true);
    // Git hides the file on Windows, where a hidden one cannot be written over.
    rmSync(path.join(two, '.git'));
    writeFileSync(path.join(two, '.git'), `gitdir: ${path.dirname(record)}\n`);
    expect(await recorded(two)).toBe(false);
  });

  it('fails for a hooks folder that git cannot name, and does not take it for none', async () => {
    const top = repository();
    git(top, 'config', 'core.hooksPath', '~nobody-here/hooks');
    await expect(facts(top)).rejects.toThrow('nobody-here');
  });

  posixCommandsOnly('gives up on a git that never answers, for its submodules and its hooks folder', async () => {
    const top = repository();
    rmSync(path.join(top, '.git/index'));
    spawnSync('mkfifo', [path.join(top, '.git/index')]);
    const late = 'Git did not answer within 0.3 seconds';
    await expect(readGitFacts(top, { withSubmodules: true, limit: 300 })).rejects.toThrow(late);
    mkdirSync(path.join(top, 'ignored'));
    git(top, 'config', 'core.hooksPath', 'ignored');
    await expect(readGitFacts(top, { withSubmodules: false, limit: 300 })).rejects.toThrow(late);
  });

  it('counts a submodule that is not checked out', async () => {
    const top = repository();
    git(top, 'update-index', '--add', '--cacheinfo', `160000,${git(top, 'rev-parse', 'HEAD')},module`);
    expect((await facts(top))?.submodules).toEqual([{ path: path.join(top, 'module'), checkedOut: false }]);
  });
});
