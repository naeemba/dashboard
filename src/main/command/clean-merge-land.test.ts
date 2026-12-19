import { describe, expect, it } from 'vitest';
import { fakeGitHub } from '../testing/fake-github';
import { landPullRequest } from './pull-request-cli';

// A land that met a conflict git merges cleanly after its checks passed (command-decision-18).
const open = { ok: true, output: 'OPEN abc123 main MERGEABLE https://github.com/acme/api/pull/12 fix-it' };
const branchConflicting = { ok: true, output: 'OPEN abc123 main CONFLICTING https://github.com/acme/api/pull/12 fix-it false' };
const pushed = { ok: true, output: 'OPEN def456 main MERGEABLE https://github.com/acme/api/pull/12 fix-it false' };
const pushedIt = async () => true;
const passed = { ok: true, output: '' };

// Seen: new-crm #1578, two lands out at two hours. Each passed, met main's line in a history.md,
// pushed the merge, and waited behind ten runs on the one runner while main moved again.
describe('a land whose clean merge of the base came once the checks passed', () => {
  const PARENT = 'api --hostname github.com repos/acme/api/commits/def456 -q .parents[0].sha';
  const onto = (sha: string) => ({ ok: true, output: `${sha}\n` });
  const landed = (github: ReturnType<typeof fakeGitHub>, cleanMerge = pushedIt) => landPullRequest(github.ports, '12', { cleanMerge });

  it('merges the clean merge it pushed without waiting on its checks', async () => {
    const github = fakeGitHub({ 'pr view': [open, open, branchConflicting, pushed, pushed], 'pr checks': [passed], 'pr merge': [{ ok: false, output: 'not mergeable' }, passed], 'api --hostname': [onto('abc123')] });
    expect(await landed(github)).toEqual({ ok: true, output: 'merged 12 at def456, its checks passed on abc123, before main was merged into it', base: 'main', branch: 'fix-it' });
    expect(github.asked.filter((each) => each.startsWith('pr checks'))).toHaveLength(1);
    expect(github.asked).toContain(PARENT);
  });

  it('waits on the checks of a head somebody else pushed', async () => {
    const github = fakeGitHub({ 'pr view': [open, open, branchConflicting, pushed, pushed, pushed], 'pr checks': [passed, passed], 'pr merge': [{ ok: false, output: 'not mergeable' }, passed], 'api --hostname': [onto('fff000')] });
    expect(await landed(github)).toMatchObject({ ok: true, output: 'merged 12 at def456' });
    expect(github.asked.filter((each) => each.startsWith('pr checks'))).toHaveLength(2);
  });

  // A base whose rules require the checks on every head refuses the merge: the land waits on them.
  it('waits on the checks when GitHub refuses the merge unwatched', async () => {
    const required = { ok: false, output: 'Required status check "test" is expected' };
    const github = fakeGitHub({ 'pr view': [open, open, branchConflicting, ...Array.from({ length: 5 }, () => pushed)], 'pr checks': [passed, passed], 'pr merge': [{ ok: false, output: 'not mergeable' }, required, passed], 'api --hostname': [onto('abc123')] });
    expect(await landed(github)).toEqual({ ok: true, output: 'merged 12 at def456', base: 'main', branch: 'fix-it' });
    expect(github.asked.filter((each) => each.startsWith('pr checks'))).toHaveLength(2);
  });

  // Conflicting at the first look, no check ran on the head: the merge pushed for it is waited on.
  it('waits on a clean merge of a head that conflicted before any check', async () => {
    const github = fakeGitHub({ 'pr view': [branchConflicting, pushed, pushed, pushed], 'pr checks': [passed], 'pr merge': [passed] });
    expect(await landed(github)).toMatchObject({ ok: true, output: 'merged 12 at def456' });
    expect(github.asked).not.toContain(PARENT);
  });

  // main moved again in the minute before the merge: the next clean merge is as checked as the first.
  it('merges unwatched again when the merge it pushed conflicts in turn', async () => {
    const again = { ok: true, output: 'OPEN def456 main CONFLICTING https://github.com/acme/api/pull/12 fix-it false' };
    const third = { ok: true, output: 'OPEN ghi789 main MERGEABLE https://github.com/acme/api/pull/12 fix-it false' };
    const github = fakeGitHub({ 'pr view': [open, open, branchConflicting, again, again, third, third], 'pr checks': [passed], 'pr merge': [{ ok: false, output: 'not mergeable' }, passed], 'api --hostname': [onto('abc123'), onto('def456')] });
    expect(await landed(github)).toMatchObject({ ok: true, output: 'merged 12 at ghi789, its checks passed on def456, before main was merged into it' });
    expect(github.asked.filter((each) => each.startsWith('pr checks'))).toHaveLength(1);
  });
});
