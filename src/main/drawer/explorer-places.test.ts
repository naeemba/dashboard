import { describe, expect, it } from 'vitest';
import { parseEveryWorktree } from '../../shared/ship/git-worktrees';
import { posixRootsOnly } from '../testing/windows-skips';
import { explorerPlaces } from './explorer-places';

const real = (path: string): string => path.replace(/^\/link/, '/work');
const listed = parseEveryWorktree([
  'worktree /work/api\nHEAD 1\nbranch refs/heads/main', 'worktree /work/api/.worktrees/fix\nHEAD 2\nbranch refs/heads/fix',
  'worktree /work/api.old\nHEAD 3333333333\ndetached',
].join('\n\n'), '/link/api');

describe('explorerPlaces', () => {
  posixRootsOnly('lists the checkout first as the project spells it, then each worktree, with the panes in each', () => {
    const panes = [{ id: '0:1', directory: '/link/api/src' }, { id: '0:2', directory: '/link/api/.worktrees/fix' }, { id: '0:3', directory: '/elsewhere' }];
    expect(explorerPlaces('/link/api', listed, panes, real)).toEqual([
      { path: '/link/api', branch: 'main', checkout: true, panes: ['0:1', '0:3'] },
      { path: '/work/api/.worktrees/fix', branch: 'fix', panes: ['0:2'] },
      { path: '/work/api.old', branch: 'detached 3333333', panes: [] },
    ]);
  });

  posixRootsOnly('lists the main checkout too for a project opened at a worktree', () => {
    expect(explorerPlaces('/work/api/.worktrees/fix', listed, [], real).map((place) => [place.path, place.checkout ?? false])).toEqual([
      ['/work/api/.worktrees/fix', true], ['/work/api', false], ['/work/api.old', false],
    ]);
  });

  posixRootsOnly('counts a pane in a project opened inside its repository as the project\'s', () => {
    const panes = [{ id: '0:1', directory: '/work/api/packages/app/src' }, { id: '0:2', directory: '/work/api/docs' }, { id: '0:3', directory: '/work/api/.worktrees/fix' }];
    expect(explorerPlaces('/work/api/packages/app', listed, panes, real).map((place) => place.panes)).toEqual([['0:1'], ['0:2'], ['0:3'], []]);
  });

  it('is the project alone where git lists nothing', () => {
    expect(explorerPlaces('/p', [], [], real)).toEqual([{ path: '/p', branch: '', checkout: true, panes: [] }]);
  });
});
