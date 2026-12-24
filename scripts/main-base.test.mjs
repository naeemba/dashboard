import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { git as gitIn, useGitTestEnvironment } from '../src/main/board/create-task-git-fixture';
import { temporaryFolder } from '../src/main/testing/temporary-folder';
import { BASE_REFS, baseLine, fileAtMainBase, filesChangedSinceMain, filesThePullRequestChanges, lineMergeBase, mergeBase, mergedMainRefusal } from './main-base.mjs';

useGitTestEnvironment();

const card = '.dashboard/board/cards/c335c842.json';
let folder = '';
const git = (...args) => gitIn(folder, ...args);
const write = (file, text) => {
  mkdirSync(dirname(join(folder, file)), { recursive: true });
  writeFileSync(join(folder, file), text);
};
const commit = (file, text) => {
  write(file, text);
  git('add', '-A');
  git('commit', '-q', '-m', file);
};

// The stack #654 failed on: quick-open is stacked on explorer, main moves a card and cuts a release,
// quick-open merges main and explorer does not, and CI checks out quick-open merged into explorer.
// Explorer and main each add a key to keys.ts, a file quick-open never touches.
function stackedPullRequest(quickOpenCommits = () => {}) {
  folder = temporaryFolder('main-base-');
  git('init', '-q', '-b', 'main');
  commit('package.json', '{ "version": "1.0.0" }');
  commit(card, '{ "column": "Doing" }');
  commit('src/keys.ts', 'first\nsecond\nthird\n');
  git('switch', '-q', '-c', 'explorer');
  commit('src/explorer.ts', 'explorer');
  commit('src/keys.ts', 'explorer key\nsecond\nthird\n');
  git('switch', '-q', '-c', 'quick-open');
  commit('src/quick-open.ts', 'quick open');
  quickOpenCommits();
  git('switch', '-q', 'main');
  commit(card, '{ "column": "Done" }');
  commit('package.json', '{ "version": "1.1.0" }');
  commit('src/keys.ts', 'first\nsecond\nmain key\n');
  git('switch', '-q', 'quick-open');
  git('merge', '-q', '--no-edit', 'main');
  git('switch', '-q', '--detach', 'explorer');
  git('merge', '-q', '--no-ff', '--no-edit', 'quick-open');
}

describe('a stacked pull request', () => {
  beforeAll(() => stackedPullRequest());

  it('carries main\'s newer card and release against its own base, which is why that base is not the one to compare with', () => {
    expect(git('diff', '--name-only', 'HEAD^1', 'HEAD').split('\n')).toEqual(expect.arrayContaining([card, 'package.json']));
  });

  it('changes no board file against main', () => {
    expect(filesChangedSinceMain('main', folder)).toEqual(['src/explorer.ts', 'src/keys.ts', 'src/quick-open.ts']);
  });

  it('changes only its own file for the README check, which reads its label alone, not one its base and main both changed', () => {
    expect(filesThePullRequestChanges('main', folder)).toEqual(['src/quick-open.ts']);
  });

  it('stands on main\'s release, so its version is unmoved', () => {
    expect(fileAtMainBase('main', 'package.json', folder)).toBe('{ "version": "1.1.0" }');
  });
});

it('still names a card the stacked pull request changes itself', () => {
  stackedPullRequest(() => commit('.dashboard/board/cards/0f879bd4.json', '{ "column": "Review" }'));
  expect(filesChangedSinceMain('main', folder)).toContain('.dashboard/board/cards/0f879bd4.json');
});

it('leaves out a file the pull request changed and put back', () => {
  stackedPullRequest(() => {
    commit('src/help.ts', 'a row');
    git('rm', '-q', 'src/help.ts');
    git('commit', '-q', '-m', 'revert');
  });
  expect(filesThePullRequestChanges('main', folder)).toEqual(['src/quick-open.ts']);
});

it('leaves out a file its base branch changed and the pull request changed and put back', () => {
  stackedPullRequest(() => {
    commit('src/explorer.ts', 'quick open edit');
    commit('src/explorer.ts', 'explorer');
  });
  expect(filesThePullRequestChanges('main', folder)).toEqual(['src/quick-open.ts']);
});

it('fails loudly in CI when main was not fetched, rather than answering no files', () => {
  stackedPullRequest();
  expect(() => filesChangedSinceMain('origin/main', folder)).toThrow('No merge base with origin/main');
});

// main goes on to 3.0.0-alpha.1 while 2.x, cut from 2.86.0, takes a fix and releases 2.86.1.
describe('a branch cut from the maintenance branch', () => {
  const spawned = (...args) => spawnSync('git', args, { cwd: folder, encoding: 'utf8' });
  const originAt = (branch) => git('update-ref', `refs/remotes/origin/${branch}`, branch);

  beforeAll(() => {
    folder = temporaryFolder('maintenance-base-');
    git('init', '-q', '-b', 'main');
    commit('package.json', '{ "version": "2.86.0" }');
    git('branch', '2.x');
    commit(card, '{ "column": "Done" }');
    commit('package.json', '{ "version": "3.0.0-alpha.1" }');
    git('switch', '-q', '2.x');
    commit('src/earlier-fix.ts', 'earlier fix');
    commit('package.json', '{ "version": "2.86.1" }');
    ['main', '2.x'].forEach(originAt);
    git('switch', '-q', '-c', 'copied-fix');
    commit('src/fix.ts', 'fix');
  });

  it('changes only its own files, and stands on 2.x\'s version, not main\'s', () => {
    expect(filesChangedSinceMain('origin/2.x', folder)).toEqual(['src/fix.ts']);
    expect(fileAtMainBase('origin/2.x', 'package.json', folder)).toBe('{ "version": "2.86.1" }');
    expect(filesChangedSinceMain('origin/main', folder)).toContain('package.json');
  });

  it('is measured from 2.x before it has a pull request, and one off main from main', () => {
    git('switch', '-q', 'copied-fix');
    expect(lineMergeBase(spawned)).toBe(git('rev-parse', '2.x').trim());
    git('switch', '-q', '-c', 'feature', 'main');
    commit('src/feature.ts', 'feature');
    expect(lineMergeBase(spawned)).toBe(git('rev-parse', 'main').trim());
  });

  it('is compared with 2.x when into it or stacked on a branch of it, and with main otherwise', () => {
    git('switch', '-q', 'copied-fix');
    expect(baseLine('2.x', spawned)).toBe('2.x');
    expect(baseLine('another-fix', spawned)).toBe('2.x');
    expect(baseLine('main', spawned)).toBe('main');
    git('switch', '-q', 'feature');
    expect(baseLine('another-feature', spawned)).toBe('main');
    expect(baseLine('retry-1.x', () => ({ status: 128, stdout: '' }))).toBe('main');
  });

  it('is refused by the version and board checks when main was merged into it', () => {
    git('switch', '-q', '-c', 'merged-main', '2.x');
    git('merge', '-q', '--no-edit', '-X', 'theirs', 'main');
    expect(filesChangedSinceMain('origin/2.x', folder)).toEqual([card, 'package.json']);
  });

  it('is refused for the merge itself once the version and board are put back, and not for a copied fix', () => {
    git('switch', '-q', '-c', 'merged-main-put-back', '2.x');
    git('merge', '-q', '--no-edit', '-X', 'theirs', 'main');
    git('rm', '-q', card);
    commit('package.json', '{ "version": "2.86.1" }');
    expect(filesChangedSinceMain('origin/2.x', folder)).toEqual([]);
    expect(mergedMainRefusal('2.x', folder)).toContain('This brings main into 2.x');
    expect(mergedMainRefusal('main', folder)).toBe('');
    git('switch', '-q', 'copied-fix');
    expect(mergedMainRefusal('2.x', folder)).toBe('');
  });
});

describe('mergeBase', () => {
  it("takes origin's main before the local one, and nothing when neither has a base", () => {
    expect(BASE_REFS).toEqual(['origin/main', 'main']);
    expect(mergeBase([{ status: 0, stdout: 'abc\n' }, { status: 0, stdout: 'old\n' }])).toBe('abc');
    expect(mergeBase([{ status: 128, stdout: '' }, { status: 0, stdout: 'old\n' }])).toBe('old');
    expect(mergeBase([{ status: 128, stdout: '' }, { status: 128, stdout: '' }])).toBeUndefined();
  });
});
