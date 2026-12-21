import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { useGitTestEnvironment } from '../board/create-task-git-fixture';
import { excludeLine, excludeWith, worktreeRoots, worktreesRefusal, worktreesRoot } from './worktree-roots';

useGitTestEnvironment();

const work = path.resolve('/Users/sharp/work');
const api = path.join(work, 'api');

describe('worktreesRoot', () => {
  // Beside the project unless it says otherwise: nothing to exclude, and a search in the real
  // checkout never walks into it.
  it('is a sibling folder named after the project by default', () => {
    expect(worktreesRoot(api)).toBe(path.join(work, 'api.worktrees'));
  });

  it('is not confused by a trailing slash on the project path', () => {
    expect(worktreesRoot(`${api}${path.sep}`)).toBe(path.join(work, 'api.worktrees'));
  });

  it('reads a setting against the project, or as it is when absolute', () => {
    expect(worktreesRoot(api, '.worktrees')).toBe(path.join(api, '.worktrees'));
    expect(worktreesRoot(api, path.resolve('/scratch/api'))).toBe(path.resolve('/scratch/api'));
  });
});

describe('worktreeRoots', () => {
  // The ones made before the setting stay beside the project, and are still found there.
  it('is the setting\'s folder, then the default, once each', () => {
    expect(worktreeRoots(api, '.worktrees')).toEqual([path.join(api, '.worktrees'), path.join(work, 'api.worktrees')]);
    expect(worktreeRoots(api)).toEqual([path.join(work, 'api.worktrees')]);
    expect(worktreeRoots(api, '../api.worktrees')).toEqual([path.join(work, 'api.worktrees')]);
  });
});

describe('worktreesRefusal', () => {
  it('refuses the project itself, a folder above it, and .git', () => {
    expect(worktreesRefusal(api, '.')).toMatch(/project's folder or one above it/);
    expect(worktreesRefusal(api, '..')).toMatch(/project's folder or one above it/);
    expect(worktreesRefusal(api, '.git/worktrees')).toMatch(/inside \.git/);
  });

  it('takes a folder of its own, inside the project or anywhere else', () => {
    expect(worktreesRefusal(api, '.worktrees')).toBeNull();
    expect(worktreesRefusal(api, '../trees')).toBeNull();
    expect(worktreesRefusal(api, path.resolve('/scratch'))).toBeNull();
  });
});

describe('excludeLine', () => {
  it('is the folder anchored at the top of the checkout, for a folder inside it only', () => {
    expect(excludeLine(api, path.join(api, '.worktrees'))).toBe('/.worktrees/');
    expect(excludeLine(api, path.join(api, 'tmp', 'trees'))).toBe('/tmp/trees/');
    expect(excludeLine(api, path.join(work, 'api.worktrees'))).toBeNull();
    expect(excludeLine(api, api)).toBeNull();
  });
});

describe('excludeWith', () => {
  it('adds the line on a line of its own, once', () => {
    expect(excludeWith('', '/.worktrees/')).toBe('/.worktrees/\n');
    expect(excludeWith('*.log', '/.worktrees/')).toBe('*.log\n/.worktrees/\n');
    expect(excludeWith('# comment\n/.worktrees/\n', '/.worktrees/')).toBeNull();
  });

  // What the ticket was about: a worktree inside the checkout does not show in its status, so the
  // ship's clean-checkout check does not refuse on it.
  it('leaves the checkout clean with a worktree inside it', () => {
    const project = temporaryFolder('worktree-roots-');
    const git = (...words: string[]): string => execFileSync('git', words, { cwd: project, encoding: 'utf8' });
    git('init', '-q', '-b', 'main');
    writeFileSync(path.join(project, 'README.md'), 'api\n');
    git('add', '.');
    git('commit', '-q', '-m', 'first');
    const root = worktreesRoot(project, '.worktrees');
    git('worktree', 'add', '-q', '-b', 'fix-it', path.join(root, 'fix-it'));
    expect(git('status', '--porcelain')).toBe('?? .worktrees/\n');

    const exclude = path.resolve(project, git('rev-parse', '--git-path', 'info/exclude').trim());
    writeFileSync(exclude, excludeWith(readFileSync(exclude, 'utf8'), excludeLine(project, root) ?? '') ?? '');
    expect(git('status', '--porcelain')).toBe('');
  });
});
