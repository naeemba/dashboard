import { mkdirSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { recentRepositories } from './recent-repositories';

const DAY = 86_400;

function home(repositories: Record<string, number>): string {
  const folder = temporaryFolder('repositories-');
  for (const [name, daysAgo] of Object.entries(repositories)) {
    const git = path.join(folder, name, '.git');
    mkdirSync(git, { recursive: true });
    writeFileSync(path.join(git, 'HEAD'), 'ref: refs/heads/main\n');
    const when = Date.now() / 1000 - daysAgo * DAY;
    utimesSync(path.join(git, 'HEAD'), when, when);
  }
  return folder;
}

const namesIn = async (folder: string, ...limits: [(() => number)?, number?]): Promise<string[]> => (await recentRepositories(folder, () => false, ...limits)).map(({ name }) => name);

describe('the repositories offered as a first project', () => {
  it('are the five changed last, in the usual places and right in the home folder', async () => {
    const folder = home({ 'Code/old': 9, 'Code/company/team/shop': 0, 'Workspace/api': 1, 'site': 2, 'work/a': 3, 'work/b': 4 });
    expect(await namesIn(folder)).toEqual(['shop', 'api', 'site', 'a', 'b']);
    expect((await recentRepositories(folder, () => false))[0]).toMatchObject({ path: path.join(folder, 'Code/company/team/shop'), place: '~/Code/company/team/shop' });
  });

  it('are the next ones where the newest are open', async () => {
    const folder = home({ 'Code/a': 0, 'Code/b': 1, 'Code/c': 2, 'Code/d': 3, 'Code/e': 4, 'Code/f': 5, 'Code/g': 6 });
    const open = ['a', 'b', 'c', 'd', 'e'].map((name) => path.join(folder, 'Code', name));
    expect((await recentRepositories(folder, (each) => open.includes(each))).map(({ name }) => name)).toEqual(['f', 'g']);
  });

  it('leave out what is too deep, a dependency, a worktree, a link and one inside another', async () => {
    const folder = home({ 'Code/a/b/c/deep': 0, 'Code/node_modules/package': 0, 'Code/shop/vendor/inner': 0, 'Code/shop': 1, 'Documents/private': 0, 'elsewhere/x/real': 0 });
    mkdirSync(path.join(folder, 'Code/worktree'));
    writeFileSync(path.join(folder, 'Code/worktree/.git'), 'gitdir: /somewhere\n');
    symlinkSync(path.join(folder, 'elsewhere/x'), path.join(folder, 'Code/linked'), 'junction');
    expect(await namesIn(folder)).toEqual(['shop']);
  });

  it('are those found by the time limit, and none in a home with no code', async () => {
    let clock = 0;
    const folder = home({ 'Code/first': 1, 'Code/a/b/late': 0 });
    // A tick for each folder looked in.
    expect(await namesIn(folder, () => { clock += 1; return clock; }, 21)).toEqual(['first']);
    expect(await namesIn(temporaryFolder('repositories-'))).toEqual([]);
  });
});
