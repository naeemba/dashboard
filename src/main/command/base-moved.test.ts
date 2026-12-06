import { describe, expect, it } from 'vitest';
import { fakeGitHub } from '../testing/fake-github';
import { BASE_MOVED_TRIES, BASE_MOVED_WAIT_MS } from './base-moved';
import { landPullRequest } from './pull-request-cli';

const open = { ok: true, output: 'OPEN abc123 main MERGEABLE https://github.com/acme/api/pull/12 fix-it false []' };
// main as read just before the merge.
const tip = { ok: true, output: 'base000\n' };
const green = { ok: true, output: '' };
// Seen on #515 and #533: a board comment committed to main between the land's read of it and its merge.
const baseMoved = { ok: false, output: 'GraphQL: Base branch was modified. Review and try the merge again. (mergePullRequest)' };
const COMPARE = 'api --hostname github.com repos/acme/api/compare/base000...main -q .status, .files[].filename';
const TIP = 'api --hostname github.com repos/acme/api/commits/main -q .sha';
const MERGE = 'pr merge 12 --merge --match-head-commit abc123';
const boardOnly = { ok: true, output: 'ahead\n.dashboard/board/cards/1.json\n.dashboard/board/cards/2.json\n' };
const merges = (github: { asked: string[] }) => github.asked.filter((each) => each === MERGE).length;

describe('a land whose merge GitHub refused because the base moved', () => {
  it('merges again when everything the base gained since the land read it is board files', async () => {
    const github = fakeGitHub({ 'pr view': [open, open, open], 'pr checks': [green], 'pr merge': [baseMoved, green], 'api --hostname': [tip, boardOnly] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: true, output: 'merged 12 at abc123', base: 'main', branch: 'fix-it' });
    expect(github.asked).toEqual(expect.arrayContaining([TIP, COMPARE]));
    expect(github.asked.indexOf(TIP)).toBeLessThan(github.asked.indexOf(MERGE));
    expect(github.waited).toEqual([BASE_MOVED_WAIT_MS]);
    expect(merges(github)).toBe(2);
  });

  it('merges again when the base is identical to the one read before the merge', async () => {
    const github = fakeGitHub({ 'pr view': [open, open, open], 'pr checks': [green], 'pr merge': [baseMoved, green], 'api --hostname': [tip, { ok: true, output: 'identical\n' }] });
    expect(await landPullRequest(github.ports, '12')).toMatchObject({ ok: true, output: 'merged 12 at abc123' });
    expect(merges(github)).toBe(2);
  });

  it('stops as before, naming the files, when the base gained anything outside .dashboard/', async () => {
    const code = { ok: true, output: 'ahead\n.dashboard/board/cards/1.json\nsrc/a.ts\n' };
    const github = fakeGitHub({ 'pr view': [open, open, open], 'pr checks': [green], 'pr merge': [baseMoved], 'api --hostname': [tip, code] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: false, output: `${baseMoved.output}\n\nmain gained changes outside .dashboard/ since the land read it: src/a.ts; gh refused to merge 12 at abc123` });
    expect(merges(github)).toBe(1);
  });

  it('stops on a base rewritten since the land read it, or one gh could not compare', async () => {
    const rewritten = fakeGitHub({ 'pr view': [open, open, open], 'pr checks': [green], 'pr merge': [baseMoved], 'api --hostname': [tip, { ok: true, output: 'diverged\n' }] });
    expect(await landPullRequest(rewritten.ports, '12')).toMatchObject({ ok: false, output: expect.stringContaining('main was rewritten since the land read it (diverged of base000)') });
    const unanswered = fakeGitHub({ 'pr view': [open, open, open], 'pr checks': [green], 'pr merge': [baseMoved], 'api --hostname': [tip, { ok: false, output: 'HTTP 404' }] });
    expect(await landPullRequest(unanswered.ports, '12')).toMatchObject({ ok: false, output: expect.stringContaining('HTTP 404\n\nmain moved since the land read it, and gh could not say what it gained') });
    const blank = fakeGitHub({ 'pr view': [open, open, open], 'pr checks': [green], 'pr merge': [baseMoved], 'api --hostname': [tip, { ok: true, output: '' }] });
    expect(await landPullRequest(blank.ports, '12')).toMatchObject({ ok: false, output: expect.stringContaining('main was rewritten since the land read it (no answer of base000)') });
    expect(merges(rewritten) + merges(unanswered) + merges(blank)).toBe(3);
  });

  it('stops without comparing when gh could not read the base or gave no url', async () => {
    const github = fakeGitHub({ 'pr view': [open, open, open], 'pr checks': [green], 'pr merge': [baseMoved], 'api --hostname': [{ ok: false, output: 'HTTP 404' }] });
    expect(await landPullRequest(github.ports, '12')).toMatchObject({ ok: false, output: expect.stringContaining('gh gave no repository or base commit for 12 to compare') });
    expect(github.asked).not.toContain(COMPARE);
    const noUrl = { ok: true, output: 'OPEN abc123 main MERGEABLE' };
    const urlless = fakeGitHub({ 'pr view': [noUrl, noUrl, noUrl], 'pr checks': [green], 'pr merge': [baseMoved] });
    expect(await landPullRequest(urlless.ports, '12')).toMatchObject({ ok: false, output: expect.stringContaining('gh gave no repository or base commit for 12 to compare') });
    expect(urlless.asked).not.toContain(TIP);
  });

  it('merges again at most BASE_MOVED_TRIES times, then says gh refused', async () => {
    const tries = BASE_MOVED_TRIES + 1;
    const github = fakeGitHub({
      'pr view': Array.from({ length: tries + 2 }, () => open), 'pr checks': [green],
      'pr merge': Array.from({ length: tries }, () => baseMoved), 'api --hostname': [tip, ...Array.from({ length: BASE_MOVED_TRIES }, () => boardOnly)],
    });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: false, output: `${baseMoved.output}\n\ngh refused to merge 12 at abc123` });
    expect(merges(github)).toBe(tries);
  });
});
