import { describe, expect, it } from 'vitest';
import { numberOf } from './glab-outside';

const target = { host: 'git.work.test', owner: 'group', name: 'project' };
const fork = { ...target, owner: 'person' };
const FORK_ID = 6;
const own = { iid: 7, source_project_id: 5, target_project_id: 5 };
const ofFork = { iid: 8, source_project_id: FORK_ID, target_project_id: 5 };

describe('the merge request of the agent\'s own branch', () => {
  const numberFor = (open: unknown[], { pushedTo = target, state = 'opened' as 'opened' | 'closed', closed = [] as unknown[] } = {}): ReturnType<typeof numberOf> => {
    const listed = (which: string): string => `projects/group%2Fproject/merge_requests?state=${which}&per_page=100&source_branch=a%2Fb`;
    const answers = new Map<string, unknown>([[listed('opened'), open], [listed('closed'), closed], ['projects/person%2Fproject', { id: FORK_ID }]]);
    return numberOf({ ownBranch: 'a/b', state }, target, pushedTo, (path) => (answers.has(path) ? Promise.resolve(answers.get(path)) : Promise.reject(new Error(path))));
  };

  it('is the project\'s own, beside one of a fork with the same branch name', async () => {
    expect(await numberFor([ofFork, own])).toBe(7);
  });

  it('is the one from the person\'s fork, where the branch is pushed there', async () => {
    expect(await numberFor([own, ofFork, { ...ofFork, iid: 9, source_project_id: 10 }], { pushedTo: fork })).toBe(8);
  });

  it('is a closed one for a reopen', async () => {
    expect(await numberFor([own], { state: 'closed', closed: [{ ...own, iid: 3 }] })).toBe(3);
    expect(await numberFor([own], { state: 'closed' })).toEqual({ refused: 'the branch a/b has no closed merge request' });
  });

  it('is refused when there is none, or more than one', async () => {
    expect(await numberFor([ofFork])).toEqual({ refused: 'the branch a/b has no open merge request' });
    expect(await numberFor([own, { ...own, iid: 9 }])).toEqual({ refused: 'the branch a/b has more than one open merge request: 7 and 9' });
  });
});
