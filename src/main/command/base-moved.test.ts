import { describe, expect, it } from 'vitest';
import { fakeGitHub } from '../testing/fake-github';
import { BASE_MOVED_TRIES, BASE_MOVED_WAIT_MS } from './base-moved';
import { landPullRequest } from './pull-request-cli';

const open = { ok: true, output: 'OPEN abc123 main MERGEABLE https://github.com/acme/api/pull/12 fix-it false []' };
const green = { ok: true, output: '' };
// Seen on new-crm: six lands run side by side, and each that merged moved main under the others' merges.
const baseMoved = { ok: false, output: 'GraphQL: Base branch was modified. Review and try the merge again. (mergePullRequest)' };
const MERGE = 'pr merge 12 --merge --match-head-commit abc123';
const merges = (github: { asked: string[] }) => github.asked.filter((each) => each === MERGE).length;
const MOVED = 'main moved under the merge of abc123; waiting on 12 again\n';

describe('a land whose merge GitHub refused because the base moved', () => {
  // Two reads of the head a try, and one after a refused merge.
  it('starts over, reading and waiting on the head again, then merges', async () => {
    const github = fakeGitHub({ 'pr view': Array.from({ length: 5 }, () => open), 'pr checks': [green, green], 'pr merge': [baseMoved, green] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: true, output: 'merged 12 at abc123', base: 'main', branch: 'fix-it', moved: MOVED });
    expect(github.asked.filter((each) => each.startsWith('pr checks'))).toHaveLength(2);
    expect(github.waited).toEqual([BASE_MOVED_WAIT_MS]);
    expect(merges(github)).toBe(2);
  });

  it('waits on a head pushed while it started over, never merging the one it noted', async () => {
    const pushed = { ok: true, output: 'OPEN def456 main MERGEABLE https://github.com/acme/api/pull/12 fix-it false []' };
    const github = fakeGitHub({ 'pr view': [open, open, open, pushed, pushed], 'pr checks': [green, green], 'pr merge': [baseMoved, green] });
    expect(await landPullRequest(github.ports, '12')).toMatchObject({ ok: true, output: 'merged 12 at def456', moved: MOVED });
    expect(github.asked.at(-1)).toBe('pr merge 12 --merge --match-head-commit def456');
  });

  it('starts over at most BASE_MOVED_TRIES times, then says gh refused', async () => {
    const tries = BASE_MOVED_TRIES + 1;
    const github = fakeGitHub({
      'pr view': Array.from({ length: tries * 3 }, () => open), 'pr checks': Array.from({ length: tries }, () => green),
      'pr merge': Array.from({ length: tries }, () => baseMoved),
    });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: false, output: `${baseMoved.output}\n\ngh refused to merge 12 at abc123`, moved: MOVED.repeat(BASE_MOVED_TRIES) });
    expect(merges(github)).toBe(tries);
  });
});
