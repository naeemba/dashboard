import { describe, expect, it } from 'vitest';
import { fakeGitHub } from '../testing/fake-github';
import { landPullRequest } from './pull-request-cli';

// A land that met a conflict git merges cleanly after its checks passed (command-decision-18).
const open = { ok: true, output: 'OPEN abc123 main MERGEABLE https://github.com/acme/api/pull/12 fix-it' };
const branchConflicting = { ok: true, output: 'OPEN abc123 main CONFLICTING https://github.com/acme/api/pull/12 fix-it false' };
const pushed = { ok: true, output: 'OPEN def456 main MERGEABLE https://github.com/acme/api/pull/12 fix-it false' };
const passed = { ok: true, output: '' };
const notMergeable = { ok: false, output: 'not mergeable' };
const pushing = (...merges: string[]) => async () => merges.shift();
const checksAsked = (github: ReturnType<typeof fakeGitHub>) => github.asked.filter((each) => each.startsWith('pr checks')).length;

// Seen: new-crm #1578, two lands out at two hours. Each passed, met main's line in a history.md,
// pushed the merge, and waited behind ten runs on the one runner while main moved again.
describe('a land whose clean merge of the base came once the checks passed', () => {
  const landed = (github: ReturnType<typeof fakeGitHub>, cleanMerge = pushing('def456')) => landPullRequest(github.ports, '12', { cleanMerge });

  it('merges the clean merge it pushed without waiting on its checks', async () => {
    const github = fakeGitHub({ 'pr view': [open, open, branchConflicting, pushed, pushed], 'pr checks': [passed], 'pr merge': [notMergeable, passed] });
    expect(await landed(github)).toEqual({ ok: true, output: 'merged 12 at def456, its checks passed on abc123, before main was merged into it', base: 'main', branch: 'fix-it' });
    expect(checksAsked(github)).toBe(1);
  });

  // A worker force-pushed its own merge of main onto abc123 in the minute after the land pushed def456.
  it('waits on the checks of a merge somebody else pushed onto the checked head', async () => {
    const theirs = { ok: true, output: 'OPEN fff000 main MERGEABLE https://github.com/acme/api/pull/12 fix-it false' };
    const github = fakeGitHub({ 'pr view': [open, open, branchConflicting, theirs, theirs, theirs], 'pr checks': [passed, passed], 'pr merge': [notMergeable, passed] });
    expect(await landed(github)).toEqual({ ok: true, output: 'merged 12 at fff000', base: 'main', branch: 'fix-it' });
    expect(checksAsked(github)).toBe(2);
  });

  // A base whose rules require the checks on every head refuses the merge: the land waits on them.
  it('waits on the checks when GitHub refuses the merge unwatched', async () => {
    const required = { ok: false, output: 'Required status check "test" is expected' };
    const github = fakeGitHub({ 'pr view': [open, open, branchConflicting, ...Array.from({ length: 5 }, () => pushed)], 'pr checks': [passed, passed], 'pr merge': [notMergeable, required, passed] });
    expect(await landed(github)).toEqual({ ok: true, output: 'merged 12 at def456', base: 'main', branch: 'fix-it' });
    expect(checksAsked(github)).toBe(2);
  });

  it('waits on a clean merge of a head that conflicted before any check', async () => {
    const github = fakeGitHub({ 'pr view': [branchConflicting, pushed, pushed, pushed], 'pr checks': [passed], 'pr merge': [passed] });
    expect(await landed(github)).toMatchObject({ ok: true, output: 'merged 12 at def456' });
    expect(checksAsked(github)).toBe(1);
  });

  // main moved again in the minute before the merge: the next clean merge is as checked as the first.
  it('merges unwatched again when the merge it pushed conflicts in turn', async () => {
    const again = { ok: true, output: 'OPEN def456 main CONFLICTING https://github.com/acme/api/pull/12 fix-it false' };
    const third = { ok: true, output: 'OPEN ghi789 main MERGEABLE https://github.com/acme/api/pull/12 fix-it false' };
    const github = fakeGitHub({ 'pr view': [open, open, branchConflicting, again, again, third, third], 'pr checks': [passed], 'pr merge': [notMergeable, passed] });
    expect(await landed(github, pushing('def456', 'ghi789'))).toMatchObject({ ok: true, output: 'merged 12 at ghi789, its checks passed on def456, before main was merged into it' });
    expect(checksAsked(github)).toBe(1);
  });

  // Starting over on a moved base keeps the merge unwatched, or it waits at the back of the queue again.
  it('merges unwatched after the base moved under the merge it pushed', async () => {
    const baseMoved = { ok: false, output: 'GraphQL: Base branch was modified. Review and try the merge again. (mergePullRequest)' };
    const github = fakeGitHub({ 'pr view': [open, open, branchConflicting, pushed, pushed, pushed, pushed], 'pr checks': [passed], 'pr merge': [notMergeable, baseMoved, passed] });
    expect(await landed(github)).toEqual({
      ok: true, output: 'merged 12 at def456, its checks passed on abc123, before main was merged into it', base: 'main', branch: 'fix-it',
      moved: 'main moved under the merge of def456; waiting on 12 again\n',
    });
    expect(checksAsked(github)).toBe(1);
  });

  // No check ran on abc123, so none passed there: the merge is waited on, and its verdict says why none ran.
  it('waits on the clean merge of a head that had no checks', async () => {
    const none = { ok: false, output: 'no checks reported on the \'fix\' branch' };
    const notFound = { ok: false, output: 'gh: Not Found (HTTP 404)' };
    const noCi = [{ ok: true, output: 'README.md' }, notFound, notFound, { ok: true, output: '2020-01-01T00:00:00Z' }];
    const github = fakeGitHub({
      'pr view': [open, open, branchConflicting, pushed, pushed, pushed], 'pr checks': [none, none],
      'pr list': [{ ok: true, output: '0 0' }, { ok: true, output: '0 0' }], 'api --hostname': [...noCi, ...noCi], 'pr merge': [notMergeable, passed],
    });
    expect(await landed(github)).toEqual({ ok: true, output: 'merged 12 at def456, a repository with no CI', base: 'main', branch: 'fix-it' });
    expect(checksAsked(github)).toBe(2);
  });
});
