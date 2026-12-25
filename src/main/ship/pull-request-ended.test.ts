import { describe, expect, it } from 'vitest';
import { answeringPrograms, remoteAt } from '../testing/answering-programs';
import { endedState, pullRequestBranch, pullRequestEnded } from './pull-request-ended';

describe('endedState', () => {
  it.each([
    ['{"state":"MERGED"}', 'merged'],
    ['{"state":"CLOSED"}', 'closed'],
    ['{"state":"merged"}', 'merged'],
    ['{"state":"closed"}', 'closed'],
  ])('reads %s as %s', (view, ended) => {
    expect(endedState(view)).toBe(ended);
  });

  it.each([['{"state":"OPEN"}'], ['{"state":"opened"}'], ['{"state":"locked"}'], ['{}'], ['null'], ['not json']])('is null for %s', (view) => {
    expect(endedState(view)).toBeNull();
  });
});

describe('pullRequestEnded', () => {
  const run = (url: string) => answeringPrograms({
    ...remoteAt(url),
    'gh pr view 12 --json state': '{"state":"MERGED"}',
    'glab api projects/:id/merge_requests/12': '{"iid":12,"state":"closed"}',
  });

  it('asks gh on a GitHub project', async () => {
    expect(await pullRequestEnded(run('git@github.com:me/app.git'), '/w', 12, 1000)).toBe('merged');
  });

  it('asks glab on a GitLab project', async () => {
    expect(await pullRequestEnded(run('git@git.arr.lan:fe/app.git'), '/w', 12, 1000)).toBe('closed');
  });

  it('says which branch it is on', async () => {
    const asked = (url: string) => answeringPrograms({
      ...remoteAt(url),
      'gh pr view 12 --json headRefName': '{"headRefName":"fix"}',
      'gh pr view 14 --json headRefName': 'not json',
      'glab api projects/:id/merge_requests/12': '{"iid":12,"source_branch":"repair"}',
    });
    const [github, gitlab] = [asked('git@github.com:me/app.git'), asked('git@git.arr.lan:fe/app.git')];
    expect(await pullRequestBranch(github, '/w', 12, 1000)).toBe('fix');
    expect(await pullRequestBranch(gitlab, '/w', 12, 1000)).toBe('repair');
    expect([await pullRequestBranch(github, '/w', 13, 1000), await pullRequestBranch(github, '/w', 14, 1000)]).toEqual([null, null]);
  });

  // Not knowing is the review going ahead.
  it('is null when the forge cannot answer', async () => {
    expect(await pullRequestEnded(run('git@github.com:me/app.git'), '/w', 13, 1000)).toBeNull();
  });
});
