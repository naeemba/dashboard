import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { git as gitIn, useGitTestEnvironment } from '../src/main/board/create-task-git-fixture';
import { temporaryFolder } from '../src/main/testing/temporary-folder';
import { fileAtMainBase, filesChangedSinceMain, filesThePullRequestChanges } from './main-base.mjs';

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
function stackedPullRequest(quickOpenCommits = () => {}) {
  folder = temporaryFolder('main-base-');
  git('init', '-q', '-b', 'main');
  commit('package.json', '{ "version": "1.0.0" }');
  commit(card, '{ "column": "Doing" }');
  git('switch', '-q', '-c', 'explorer');
  commit('src/explorer.ts', 'explorer');
  git('switch', '-q', '-c', 'quick-open');
  commit('src/quick-open.ts', 'quick open');
  quickOpenCommits();
  git('switch', '-q', 'main');
  commit(card, '{ "column": "Done" }');
  commit('package.json', '{ "version": "1.1.0" }');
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
    expect(filesChangedSinceMain('main', folder)).toEqual(['src/explorer.ts', 'src/quick-open.ts']);
  });

  it('changes only its own file for the README check, which reads its label alone', () => {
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

it('fails loudly in CI when main was not fetched, rather than answering no files', () => {
  stackedPullRequest();
  expect(() => filesChangedSinceMain('origin/main', folder)).toThrow('No merge base with origin/main');
});
