import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { useGitTestEnvironment } from '../board/create-task-git-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { baseBranch, baseBranchNow, setBase } from './base-branch';

useGitTestEnvironment();

const git = (folder: string, ...words: string[]): string => execFileSync('git', words, { cwd: folder, encoding: 'utf8' }).trim();

// A bare repository with a main and a develop branch, standing in for a remote.
function remoteWithDevelop(): string {
  const bare = temporaryFolder('base-branch-remote-');
  git(bare, 'init', '--quiet', '--bare');
  const seed = temporaryFolder('base-branch-seed-');
  git(seed, 'init', '--quiet', '-b', 'main');
  git(seed, 'commit', '--quiet', '--allow-empty', '-m', 'start');
  git(seed, 'branch', 'develop');
  git(seed, 'push', '--quiet', bare, 'main', 'develop');
  return bare;
}

// The project of the card: its work on `gitlab`, beside a `github-deprecated` the local main still tracks.
function twoRemotes(): string {
  const project = temporaryFolder('base-branch-project-');
  git(project, 'init', '--quiet', '-b', 'main');
  git(project, 'remote', 'add', 'github-deprecated', remoteWithDevelop());
  git(project, 'remote', 'add', 'gitlab', remoteWithDevelop());
  git(project, 'fetch', '--quiet', 'github-deprecated');
  git(project, 'fetch', '--quiet', 'gitlab');
  git(project, 'config', 'branch.main.remote', 'github-deprecated');
  return project;
}

describe('setBase', () => {
  it('makes the remote <remote>/<branch> names the project\'s, for every reader', async () => {
    const project = twoRemotes();
    expect(await baseBranch(project)).toEqual({ remote: 'github-deprecated', branch: 'main' });

    expect(await setBase(project, 'gitlab/develop')).toEqual({ remote: 'gitlab', branch: 'develop' });

    expect(await baseBranch(project)).toEqual({ remote: 'gitlab', branch: 'develop' });
    expect(baseBranchNow(project)).toEqual({ remote: 'gitlab', branch: 'develop' });
  });

  it('points the project\'s own remote at a bare branch, keeping the remote', async () => {
    const project = twoRemotes();
    await setBase(project, 'gitlab/main');
    expect(await setBase(project, 'develop')).toEqual({ remote: 'gitlab', branch: 'develop' });
    expect(await baseBranch(project)).toEqual({ remote: 'gitlab', branch: 'develop' });
  });

  it('keeps no remote when git refuses the branch', async () => {
    const project = twoRemotes();
    await expect(setBase(project, 'gitlab/nowhere')).rejects.toThrow();
    expect(await baseBranch(project)).toEqual({ remote: 'github-deprecated', branch: 'main' });
  });
});
