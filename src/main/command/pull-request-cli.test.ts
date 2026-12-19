import { describe, expect, it } from 'vitest';
import { fakeGitHub } from '../testing/fake-github';
import { isNetworkError, RETRY_WAITS_MS } from './gh-answer';
import { conflictedFiles, conflictLine, HAND_OFFS, landedAroundVerdict, landPullRequest, NEW_HEAD_POLL_MS, NEW_HEAD_WAIT_MS, NO_CHECKS_WAIT_MS, parsePullRequestCommand, PULL_REQUEST_USAGE, pushCleanMerge, releaseLanded, waitOnPullRequest } from './pull-request-cli';

const open = { ok: true, output: 'OPEN abc123 main MERGEABLE https://github.com/acme/api/pull/12 fix-it' };
const conflicting = { ok: true, output: 'OPEN abc123 main CONFLICTING https://github.com/acme/api/pull/12' };
const RECENT_CHECKS = 'pr list --repo github.com/acme/api --state merged --limit 20 --json statusCheckRollup -q [.[].statusCheckRollup[]] | "\\(length) \\(map(select((.workflowName // "") == "")) | length)"';
const none = { ok: false, output: 'no checks reported on the \'fix\' branch' };
// The head commit's date, long past the minute a service is given to report.
const longAgo = { ok: true, output: '2020-01-01T00:00:00Z' };
const lostAnswer = 'Post https://api.github.com/graphql: unexpected EOF';
// Every try a patient gh call makes, each answer lost.
const lostEveryTry = () => Array.from({ length: RETRY_WAITS_MS.length + 1 }, () => ({ ok: false, output: lostAnswer }));
const MERGE = 'pr merge 12 --merge --match-head-commit abc123';
// A read that fails is asked for before the minute and again after it: the same answers, both times.
const bothAsks = <T>(answers: T[]) => [...answers, ...answers];
const merges = (github: { asked: string[] }) => github.asked.filter((each) => each === MERGE).length;
const conflicts = { base: 'main', sha: 'abc123', branch: 'fix-it' };
// Seen: gh pr checks --watch follows the head, so a push during the wait had it print "checks
// passed" on the commit noted before the push, whose check had failed.
const pushedDuring = { ok: true, output: 'OPEN def456 main MERGEABLE https://github.com/acme/api/pull/12 fix-it false' };
const MOVED = 'the head moved from abc123 to def456 during the wait; waiting on def456\n';
// A git that answers in turn and records the words it was asked.
const gitAnswering = (...answers: { ok: boolean; output: string }[]) => {
  const asked: string[] = [];
  return { asked, git: async (_folder: string, words: string[]) => { asked.push(words.join(' ')); return answers.shift() ?? { ok: false, output: 'asked too often' }; } };
};

describe('parsePullRequestCommand', () => {
  // --project is taken out before, by boardTarget, as for `board`.
  it('reads land and its pull request', () => {
    expect(parsePullRequestCommand(['land', '12'])).toEqual({ ok: true, verb: 'land', target: '12', keep: false });
    expect(parsePullRequestCommand(['wait', '12'])).toEqual({ ok: true, verb: 'wait', target: '12', keep: false });
    expect(parsePullRequestCommand(['land', '12', '--keep'])).toEqual({ ok: true, verb: 'land', target: '12', keep: true });
    expect(parsePullRequestCommand(['land', '--keep', '12'])).toEqual({ ok: true, verb: 'land', target: '12', keep: true });
    expect(parsePullRequestCommand(['wait', '12', '--keep'])).toMatchObject({ ok: false });
    expect(parsePullRequestCommand(['ready', '12', '--undo'])).toEqual({ ok: true, write: { verb: 'ready', target: '12', undo: true } });
  });

  it('reads comment\'s --body=<text>, as gh does', () => {
    expect(parsePullRequestCommand(['comment', '12', '--body=done'])).toEqual({ ok: true, write: { verb: 'comment', target: '12', body: 'done' } });
    expect(parsePullRequestCommand(['land', '--keep=yes', '12'])).toEqual({ ok: false, message: PULL_REQUEST_USAGE });
  });

  it('answers no verb with the usage and refuses anything else', () => {
    expect(parsePullRequestCommand([])).toEqual({ ok: false, message: PULL_REQUEST_USAGE });
    expect(parsePullRequestCommand(['merge', '12'])).toMatchObject({ ok: false, message: expect.stringContaining('no such command: merge') });
    expect(parsePullRequestCommand(['land'])).toMatchObject({ ok: false });
    expect(parsePullRequestCommand(['land', '12', '13'])).toMatchObject({ ok: false });
    expect(parsePullRequestCommand(['land', '--help'])).toEqual({ ok: false, message: PULL_REQUEST_USAGE });
  });
});

describe('landPullRequest', () => {
  it('merges the head commit it noted once every check on it passed', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [{ ok: true, output: 'all green' }], 'pr merge': [{ ok: true, output: '' }] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: true, output: 'merged 12 at abc123', base: 'main', branch: 'fix-it' });
    expect(github.asked.at(-1)).toBe(MERGE);
  });

  it('merges nothing when a check fails', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [{ ok: false, output: 'test\tfail' }] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: false, output: 'test\tfail\n\na check failed on abc123; 12 is not merged' });
    expect(github.asked.some((each) => each.startsWith('pr merge'))).toBe(false);
  });

  // Seen: the status table printed about six times, then "a check failed", and no word of which test.
  it('prints the failing checks in place of gh\'s watch when gh lists them', async () => {
    const failing = { ok: false, output: 'lint\thttps://ci.example.com/build/3' };
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [{ ok: false, output: 'lint\tfail\nlint\tfail' }, failing] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: false, output: 'failed: lint https://ci.example.com/build/3\n\na check failed on abc123; 12 is not merged' });
  });

  // Seen: tech-news-channel, nine lands waiting a minute each before "a repository with no CI".
  it('merges at once, with no minute\'s wait, in a repository whose pull requests never reported a check and that has no workflow', async () => {
    const noWorkflows = { ok: false, output: 'gh: Not Found (HTTP 404)' };
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none], 'pr list': [{ ok: true, output: '0 0' }], 'api --hostname': [{ ok: true, output: 'README.md' }, noWorkflows, noWorkflows, longAgo], 'pr merge': [{ ok: true, output: '' }] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: true, output: 'merged 12 at abc123, a repository with no CI', base: 'main', branch: 'fix-it' });
    expect(github.waited).toEqual([]);
    expect(github.asked.filter((each) => each === RECENT_CHECKS)).toHaveLength(1);
  });

  // A service installed since the last merged pull request has reported on none of them, and has no
  // workflow file: right after a push it may not have reported yet, so the minute is waited.
  it('asks again a minute on, though nothing would start, when the head commit is under a minute old', async () => {
    const noWorkflows = { ok: false, output: 'gh: Not Found (HTTP 404)' };
    const justNow = { ok: true, output: new Date().toISOString() };
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, { ok: true, output: 'vercel\tpass' }], 'pr list': [{ ok: true, output: '0 0' }], 'api --hostname': [{ ok: true, output: 'README.md' }, noWorkflows, noWorkflows, justNow], 'pr merge': [{ ok: true, output: '' }] });
    expect(await landPullRequest(github.ports, '12')).toMatchObject({ ok: true, output: 'merged 12 at abc123' });
    expect(github.waited).toEqual([NO_CHECKS_WAIT_MS]);
    expect(github.asked).toContain('api --hostname github.com repos/acme/api/commits/abc123 -q .commit.committer.date');
  });

  // Seen in review: an answer lost before the minute was kept, and printed after it without asking again.
  it('asks whether the repository has CI again after the minute when the first answer was lost', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, none], 'pr list': [...lostEveryTry(), { ok: true, output: '0 0' }], 'pr merge': [{ ok: true, output: '' }] });
    expect(await landPullRequest(github.ports, '12')).toMatchObject({ ok: true, output: 'merged 12 at abc123, a repository with no CI' });
    expect(github.waited).toContain(NO_CHECKS_WAIT_MS);
  });

  // A pull request adding the repository's first workflow has CI coming: it is given the minute.
  it('asks again a minute on in a repository with no checks yet when a workflow would run on the change', async () => {
    const ci = { ok: true, output: '.github/workflows/ci.yml' };
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, none], 'pr list': [{ ok: true, output: '0 0' }], 'api --hostname': [ci, ci, { ok: false, output: 'gh: Not Found (HTTP 404)' }, { ok: true, output: 'on: [pull_request]\n' }], 'pr merge': [{ ok: true, output: '' }] });
    expect(await landPullRequest(github.ports, '12')).toMatchObject({ ok: true, output: 'merged 12 at abc123, a repository with no CI' });
    expect(github.waited).toEqual([NO_CHECKS_WAIT_MS]);
  });

  // Seen: CI that never started on the head commit, and the land merged it unchecked. CI on a push
  // trigger runs no pull_request event, and still reports its checks on the merged pull requests.
  it('merges nothing when no checks start in a repository whose pull requests run CI, whatever triggers it', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, none], 'pr list': [{ ok: true, output: '2 2' }] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: false, output: 'no checks reported on abc123 a minute on, in a repository whose pull requests run CI; 12 is not merged' });
    expect(github.asked.some((each) => each.startsWith('api'))).toBe(false);
    expect(merges(github)).toBe(0);
  });

  // A url target may name another repository than the folder's: its CI is the one asked about.
  it('asks the pull request\'s own repository, on its own host, whether it runs CI', async () => {
    const url = 'https://git.example.com/other/web/pull/5';
    const view = { ok: true, output: `OPEN abc123 main MERGEABLE ${url}` };
    const github = fakeGitHub({ 'pr view': [view, view], 'pr checks': [none, none], 'pr list': [{ ok: true, output: '7 7' }] });
    expect(await landPullRequest(github.ports, url)).toMatchObject({ ok: false });
    expect(github.asked).toContain(RECENT_CHECKS.replace('github.com/acme/api', 'git.example.com/other/web'));
    expect(github.asked.some((each) => each.startsWith('pr merge'))).toBe(false);
  });

  it('merges nothing when gh cannot say whether the repository\'s pull requests report checks', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, none], 'pr list': bothAsks([{ ok: false, output: 'HTTP 403' }]) });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: false, output: 'HTTP 403\n\nno checks reported on abc123, and gh could not say whether the repository has CI; 12 is not merged' });
    expect(merges(github)).toBe(0);
  });

  it('says the answer was lost when asking whether the repository has CI lost it every try', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, none], 'pr list': bothAsks(lostEveryTry()) });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: false, output: `${lostAnswer}\n\nlost gh's answer for 4 minutes asking whether 12's repository has CI; nothing is merged, run it again` });
    expect(merges(github)).toBe(0);
  });

  // Never the folder's repository in its place: a url target may name another.
  it('merges nothing when gh gives no url for the pull request', async () => {
    const github = fakeGitHub({ 'pr view': [{ ok: true, output: 'OPEN abc123 main MERGEABLE' }, open], 'pr checks': [none, none] });
    expect(await landPullRequest(github.ports, '12')).toMatchObject({ ok: false, output: expect.stringContaining('gh gave no repository for 12') });
    expect(github.asked.some((each) => each.startsWith('pr list') || each.startsWith('pr merge'))).toBe(false);
  });

  it('waits on checks that started by the second ask', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, { ok: false, output: 'lint\tfail' }] });
    expect(await landPullRequest(github.ports, '12')).toMatchObject({ ok: false, output: expect.stringContaining('a check failed') });
  });

  it('watches once more when the wait on the checks lost its answer', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [{ ok: false, output: lostAnswer }, { ok: true, output: '' }], 'pr merge': [{ ok: true, output: '' }] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: true, output: 'merged 12 at abc123', base: 'main', branch: 'fix-it' });
  });

  it('says the answer was lost, not that a check failed, once every try lost it', async () => {
    const github = fakeGitHub({ 'pr view': [open], 'pr checks': lostEveryTry() });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: false, output: `${lostAnswer}\n\nlost gh's answer for 4 minutes waiting on the checks of 12; nothing is merged, run it again` });
    expect(merges(github)).toBe(0);
    expect(github.waited).toEqual(RETRY_WAITS_MS);
  });

  it('says the answer was lost when reading the pull request lost it every try', async () => {
    const github = fakeGitHub({ 'pr view': lostEveryTry() });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: false, output: `${lostAnswer}\n\nlost gh's answer for 4 minutes reading 12; nothing is merged, run it again` });
    expect(github.asked.some((each) => each.startsWith('pr checks'))).toBe(false);
  });

  // Seen: a land that gave up on gh's first question, with the network down for a minute.
  it('asks again, waiting longer each time, when gh cannot reach GitHub', async () => {
    const offline = { ok: false, output: 'error connecting to api.github.com\ncheck your internet connection or https://githubstatus.com' };
    const github = fakeGitHub({ 'pr view': [offline, offline, offline, open, open], 'pr checks': [{ ok: true, output: '' }], 'pr merge': [{ ok: true, output: '' }] });
    expect(await landPullRequest(github.ports, '12')).toMatchObject({ ok: true });
    expect(github.waited).toEqual(RETRY_WAITS_MS.slice(0, 3));
  });

  // A push during the wait moves the head off the noted commit, and GitHub refuses the merge.
  it('says the merge gh refused', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [{ ok: true, output: '' }], 'pr merge': [{ ok: false, output: 'Head branch was modified' }] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: false, output: 'Head branch was modified\n\ngh refused to merge 12 at abc123' });
    expect(merges(github)).toBe(1);
  });

  // Seen: the merge went through and only gh's answer was lost.
  it('reports merged when the merge call failed but the pull request merged at the noted commit', async () => {
    const github = fakeGitHub({ 'pr view': [open, open, { ok: true, output: 'MERGED abc123 main' }], 'pr checks': [{ ok: true, output: '' }], 'pr merge': [{ ok: false, output: lostAnswer }] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: true, output: 'merged 12 at abc123', base: 'main', branch: 'fix-it' });
    expect(merges(github)).toBe(1);
  });

  it('tries a merge lost to a network error once more', async () => {
    const github = fakeGitHub({ 'pr view': [open, open, open], 'pr checks': [{ ok: true, output: '' }], 'pr merge': [{ ok: false, output: lostAnswer }, { ok: true, output: '' }] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: true, output: 'merged 12 at abc123', base: 'main', branch: 'fix-it' });
    expect(merges(github)).toBe(2);
  });

  it('stops once every try lost the merge\'s answer', async () => {
    const tries = RETRY_WAITS_MS.length + 1;
    const github = fakeGitHub({ 'pr view': Array.from({ length: tries + 2 }, () => open), 'pr checks': [{ ok: true, output: '' }], 'pr merge': lostEveryTry() });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: false, output: `${lostAnswer}\n\nlost gh's answer merging 12 at abc123; it may have merged, check before running it again` });
    expect(merges(github)).toBe(tries);
    expect(github.waited).toEqual(RETRY_WAITS_MS);
  });

  // CI does not run on a pull request that conflicts: the land says so instead of "no checks reported".
  it('says a pull request conflicts before waiting on it', async () => {
    const github = fakeGitHub({ 'pr view': [conflicting] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: false, output: '12 conflicts with main', conflicts: { base: 'main', sha: 'abc123', branch: '' } });
    expect(github.asked).toHaveLength(1);
  });

  it('says a pull request conflicts when it came to after the first look', async () => {
    const github = fakeGitHub({ 'pr view': [open, conflicting], 'pr checks': [none, none] });
    expect(await landPullRequest(github.ports, '12')).toMatchObject({ ok: false, conflicts: { base: 'main', sha: 'abc123' } });
  });

  it('says a merge refused for a conflict is one', async () => {
    const refused = { ok: false, output: 'Pull request acme/api#12 is not mergeable: the merge commit cannot be cleanly created.' };
    const github = fakeGitHub({ 'pr view': [open, open, conflicting], 'pr checks': [{ ok: true, output: '' }], 'pr merge': [refused] });
    expect(await landPullRequest(github.ports, '12')).toMatchObject({ ok: false, conflicts: { base: 'main', sha: 'abc123' } });
    expect(merges(github)).toBe(1);
  });

  // Merged at another commit is not the commit whose checks passed.
  it('does not count a merge at another commit', async () => {
    const github = fakeGitHub({ 'pr view': [open, open, { ok: true, output: 'MERGED def456 main' }], 'pr checks': [{ ok: true, output: '' }], 'pr merge': [{ ok: false, output: 'Head branch was modified' }] });
    expect(await landPullRequest(github.ports, '12')).toMatchObject({ ok: false });
  });

  it('lands nothing that is not open', async () => {
    const github = fakeGitHub({ 'pr view': [{ ok: true, output: 'MERGED abc123 main' }] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: false, output: 'pull request 12 is merged, not open' });
    expect(github.asked).toHaveLength(1);
  });

  it('lands only the moved head, once its own checks passed', async () => {
    const github = fakeGitHub({ 'pr view': [open, pushedDuring, pushedDuring], 'pr checks': [{ ok: true, output: 'all green' }, { ok: true, output: 'all green' }], 'pr merge': [{ ok: true, output: '' }] });
    expect(await landPullRequest(github.ports, '12')).toEqual({ ok: true, output: 'merged 12 at def456', base: 'main', branch: 'fix-it', moved: MOVED });
    expect(github.asked.filter((each) => each.startsWith('pr merge'))).toEqual(['pr merge 12 --merge --match-head-commit def456']);
  });

  it('merges nothing when the head cannot be read again after the watch', async () => {
    const refused = fakeGitHub({ 'pr view': [open, { ok: false, output: 'HTTP 404' }], 'pr checks': [{ ok: true, output: 'all green' }], 'pr merge': [{ ok: true, output: '' }] });
    expect(await landPullRequest(refused.ports, '12')).toEqual({ ok: false, output: 'HTTP 404' });
    expect(refused.asked.some((each) => each.startsWith('pr merge'))).toBe(false);
  });
});

describe('waitOnPullRequest', () => {
  const draft = { ok: true, output: `${open.output} true` };

  // workers-decision-11: the pane pool's slot is given back around the wait on the checks alone.
  it('gives the slot back for the wait on the checks, and asks for it again however the wait ends', async () => {
    const said: string[] = [];
    const github = fakeGitHub({ 'pr view': [open, open, open, open], 'pr checks': [{ ok: true, output: 'all green' }, { ok: false, output: 'test failed' }] });
    const slot = {
      giveBack: async () => { said.push(`give back after ${github.asked.length} asked`); },
      reclaim: async () => { said.push(`reclaim after ${github.asked.length} asked`); },
    };
    await waitOnPullRequest({ ...github.ports, slot }, '12');
    await waitOnPullRequest({ ...github.ports, slot }, '12');
    expect(said).toEqual(['give back after 1 asked', 'reclaim after 2 asked', 'give back after 4 asked', 'reclaim after 5 asked']);
  });

  it('asks nothing of the pool for a pull request it never waits on', async () => {
    const said: string[] = [];
    const github = fakeGitHub({ 'pr view': [{ ok: true, output: 'MERGED abc123 main MERGEABLE https://github.com/acme/api/pull/12 fix-it' }] });
    const slot = { giveBack: async () => { said.push('give back'); }, reclaim: async () => { said.push('reclaim'); } };
    expect(await waitOnPullRequest({ ...github.ports, slot }, '12')).toMatchObject({ ok: false });
    expect(said).toEqual([]);
  });

  it('waits on the head commit\'s checks and merges nothing', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [{ ok: true, output: 'all green' }] });
    expect(await waitOnPullRequest(github.ports, '12')).toEqual({ ok: true, output: 'checks passed on abc123' });
    expect(github.asked.some((each) => each.startsWith('pr merge'))).toBe(false);
  });

  // This repository's CI runs on a draft: refusing every draft refused checks that had passed.
  it('waits on a draft whose checks run', async () => {
    const github = fakeGitHub({ 'pr view': [draft, draft], 'pr checks': [{ ok: true, output: 'all green' }] });
    expect(await waitOnPullRequest(github.ports, '12')).toEqual({ ok: true, output: 'checks passed on abc123' });
  });

  it('refuses a draft no checks start on, asking for none of the repository\'s', async () => {
    const github = fakeGitHub({ 'pr view': [draft, draft], 'pr checks': [none, none] });
    expect(await waitOnPullRequest(github.ports, '12')).toEqual({ ok: false, output: expect.stringContaining('12 is a draft') });
    expect(github.asked.some((each) => each.startsWith('pr list'))).toBe(false);
  });

  it('says what failed, as land does', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [{ ok: false, output: 'test\tfail' }] });
    expect(await waitOnPullRequest(github.ports, '12')).toMatchObject({ ok: false, output: expect.stringContaining('a check failed on abc123') });
  });

  it('waits again on a head that moved during the wait, and names the commit that passed', async () => {
    const github = fakeGitHub({ 'pr view': [open, pushedDuring, pushedDuring], 'pr checks': [{ ok: true, output: 'all green' }, { ok: true, output: 'all green' }] });
    expect(await waitOnPullRequest(github.ports, '12')).toEqual({ ok: true, output: 'checks passed on def456', moved: MOVED });
  });

  // Two pushes during the wait: each move is named, in the order it was pushed.
  it('names every move of a head pushed twice, in push order', async () => {
    const pushedAgain = { ok: true, output: 'OPEN ghi789 main MERGEABLE https://github.com/acme/api/pull/12 fix-it false' };
    const green = { ok: true, output: 'all green' };
    const github = fakeGitHub({ 'pr view': [open, pushedDuring, pushedAgain, pushedAgain], 'pr checks': [green, green, green] });
    expect(await waitOnPullRequest(github.ports, '12')).toEqual({ ok: true, output: 'checks passed on ghi789', moved: `${MOVED}the head moved from def456 to ghi789 during the wait; waiting on ghi789\n` });
  });

  it('names the moved head a check failed on', async () => {
    const github = fakeGitHub({ 'pr view': [open, pushedDuring, pushedDuring], 'pr checks': [{ ok: true, output: 'all green' }, { ok: false, output: 'test\tfail' }] });
    expect(await waitOnPullRequest(github.ports, '12')).toEqual({ ok: false, output: 'test\tfail\n\na check failed on def456; 12 is not merged', moved: MOVED });
  });

  // A conflict's verdict is the files, printed in place of the output, so the move is a field of its own.
  it('says the head moved before a conflict the new head brought', async () => {
    const movedIntoConflict = { ok: true, output: 'OPEN def456 main CONFLICTING https://github.com/acme/api/pull/12 fix-it false' };
    const github = fakeGitHub({ 'pr view': [open, movedIntoConflict], 'pr checks': [{ ok: true, output: 'all green' }] });
    expect(await waitOnPullRequest(github.ports, '12')).toMatchObject({ ok: false, conflicts: { sha: 'def456' }, moved: MOVED });
  });

  it('passes nothing when the head cannot be read again after the watch', async () => {
    const lostRead = fakeGitHub({ 'pr view': [open, ...lostEveryTry()], 'pr checks': [{ ok: true, output: 'all green' }] });
    expect(await waitOnPullRequest(lostRead.ports, '12')).toMatchObject({ ok: false, output: expect.stringContaining('reading 12 after its checks; nothing is merged') });
  });

  it('passes a repository with no CI', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, none], 'pr list': [{ ok: true, output: '0' }] });
    expect(await waitOnPullRequest(github.ports, '12')).toEqual({ ok: true, output: 'no checks to wait on at abc123, a repository with no CI' });
  });
});

// Every door that waits on CI goes through the one wait: `pr wait`, and `pr land` before it merges.
describe.each([
  ['pr wait', waitOnPullRequest, 'no checks to wait on at abc123, no workflow runs on its changed files'],
  ['pr land', landPullRequest, 'merged 12 at abc123, no workflow runs on its changed files'],
] as const)('%s on a head no check ran on', (door, run, passes) => {
  const skippedChecks = JSON.stringify([{ __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'SKIPPED', workflowName: 'CI' }]);
  const skippedHead = { ok: true, output: `${open.output} false ${skippedChecks}` };
  const srcOnly = { ok: true, output: 'on:\n  pull_request:\n    paths: [\'src/**\']\n' };
  const ciOnly = { ok: true, output: '.github/workflows/ci.yml' };
  const files = { ok: true, output: 'docs/board/history.md\nREADME.md' };
  const listed = { ok: true, output: '.github/workflows/ci.yml\n.github/workflows/release.yml' };
  const docsIgnored = { ok: true, output: 'on:\n  pull_request:\n    paths-ignore: [\'docs/**\', \'**.md\']\n  push:\n    branches: [main]\n' };
  const release = { ok: true, output: 'on:\n  push:\n    tags: [\'v*\']\n' };
  const everyChange = { ok: true, output: 'on: [pull_request]\n' };

  // Seen: new-crm #1351 and #1352, docs only, refused in a repository whose CI ignores docs.
  it('passes it when no workflow\'s filters take its changed files, reading them at the head commit', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, none], 'pr list': [{ ok: true, output: '40 0' }], 'api --hostname': [files, listed, listed, docsIgnored, release, docsIgnored, release, longAgo], 'pr merge': [{ ok: true, output: '' }] });
    expect(await run(github.ports, '12')).toMatchObject({ ok: true, output: passes });
    expect(github.asked).toContain('api --hostname github.com repos/acme/api/pulls/12/files --paginate -q .[].filename');
    // Nothing is coming, so the minute is not waited, and the workflows are read once.
    expect(github.waited).toEqual([]);
    expect(github.asked).toContain('api --hostname github.com repos/acme/api/contents/.github/workflows/ci.yml?ref=abc123 -H Accept: application/vnd.github.raw');
    if (door === 'pr land') expect(github.asked.at(-1)).toBe(MERGE);
  });

  it('refuses it, naming the workflow, when one should have run', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, none], 'pr list': [{ ok: true, output: '40 0' }], 'api --hostname': [files, listed, listed, everyChange] });
    expect(await run(github.ports, '12')).toEqual({ ok: false, output: 'no checks reported on abc123 a minute on, and .github/workflows/ci.yml should run on it; 12 is not merged' });
    expect(merges(github)).toBe(0);
  });

  it.each([
    ['its changed files', [{ ok: false, output: 'HTTP 403' }]],
    ['the workflow list', [files, { ok: false, output: 'HTTP 403' }]],
    ['the base\'s workflow list', [files, listed, { ok: false, output: 'HTTP 403' }]],
    ['a workflow file', [files, listed, listed, { ok: false, output: 'HTTP 403' }]],
  ])('refuses it when gh cannot read %s', async (_what, answers) => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, none], 'pr list': [{ ok: true, output: '40 0' }], 'api --hostname': bothAsks(answers) });
    expect(await run(github.ports, '12')).toEqual({ ok: false, output: 'HTTP 403\n\nno checks reported on abc123, and gh could not read the workflows that would run on it; 12 is not merged' });
  });

  // The contents API answers 404 for a folder that does not exist: no workflows at that ref.
  it.each([
    ['the head', [files, { ok: false, output: 'gh: Not Found (HTTP 404)' }, listed, docsIgnored, release]],
    ['the base', [files, listed, { ok: false, output: 'gh: Not Found (HTTP 404)' }, docsIgnored, release]],
  ])('reads no workflows folder at %s as no workflows there', async (_where, answers) => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, none], 'pr list': [{ ok: true, output: '40 0' }], 'api --hostname': answers, 'pr merge': [{ ok: true, output: '' }] });
    expect(await run(github.ports, '12')).toMatchObject({ ok: true, output: passes });
  });

  it('says the answer was lost when reading the workflows lost it every try', async () => {
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, none], 'pr list': [{ ok: true, output: '40 0' }], 'api --hostname': bothAsks(lostEveryTry()) });
    expect(await run(github.ports, '12')).toMatchObject({ ok: false, output: expect.stringContaining('reading the workflows of 12; nothing is merged') });
  });

  // Seen: new-crm #1328, a draft whose pushes' runs all skipped, called green.
  it('waits a minute on a head whose checks all skipped, then refuses it as no run', async () => {
    const draftSkipped = { ok: true, output: `${open.output} true ${skippedChecks}` };
    const github = fakeGitHub({ 'pr view': [open, draftSkipped, draftSkipped], 'pr checks': [{ ok: true, output: 'all green' }, { ok: true, output: 'all green' }] });
    expect(await run(github.ports, '12')).toEqual({ ok: false, output: 'only skipped checks on abc123, and 12 is a draft, which CI may skip; mark it ready (pr ready 12) and run it again if it should run' });
    expect(github.waited).toEqual([NO_CHECKS_WAIT_MS]);
  });

  it.each([['a draft', 'true', 'only skipped checks on abc123, and 12 is a draft'], ['a ready one', 'false', 'only skipped checks on abc123 a minute on, and .github/workflows/ci.yml should run on it']])('takes checks it cannot read on %s as no run, never as passed', async (_which, isDraft, refusal) => {
    const garbled = { ok: true, output: `${open.output} ${isDraft} [{"conclusion":` };
    const github = fakeGitHub({ 'pr view': [open, garbled, garbled], 'pr checks': [{ ok: true, output: '' }, { ok: true, output: '' }], 'pr list': [{ ok: true, output: '40 0' }], 'api --hostname': [files, ciOnly, ciOnly, everyChange] });
    expect(await run(github.ports, '12')).toMatchObject({ ok: false, output: expect.stringContaining(refusal) });
    expect(merges(github)).toBe(0);
  });

  it('waits on the run that starts after the skipped ones', async () => {
    const ran = JSON.stringify([{ __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'SKIPPED' }, { __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'SUCCESS' }]);
    const github = fakeGitHub({ 'pr view': [open, skippedHead, { ok: true, output: `${open.output} false ${ran}` }], 'pr checks': [{ ok: true, output: '' }, { ok: true, output: '' }], 'pr merge': [{ ok: true, output: '' }] });
    expect(await run(github.ports, '12')).toMatchObject({ ok: true, output: door === 'pr land' ? 'merged 12 at abc123' : 'checks passed on abc123' });
    expect(github.waited).toEqual([NO_CHECKS_WAIT_MS]);
    expect(github.asked.filter((each) => each.startsWith('pr view'))).toHaveLength(3);
  });

  // Seen in review: a draft's skipped checks under a trigger without ready_for_review stay on the head
  // after pr ready. Skipped is no run, so a workflow whose filters take the change refuses it.
  it('refuses a ready pull request whose checks still all skip a minute on when a workflow takes its files', async () => {
    const github = fakeGitHub({ 'pr view': [open, skippedHead, skippedHead], 'pr checks': [{ ok: true, output: '' }, { ok: true, output: '' }], 'pr list': [{ ok: true, output: '40 0' }], 'api --hostname': [files, ciOnly, ciOnly, everyChange] });
    expect(await run(github.ports, '12')).toEqual({ ok: false, output: 'only skipped checks on abc123 a minute on, and .github/workflows/ci.yml should run on it; 12 is not merged' });
    expect(github.waited).toEqual([NO_CHECKS_WAIT_MS]);
    expect(merges(github)).toBe(0);
  });

  // Skipped checks prove the repository has CI, even when no merged pull request reported one yet.
  it('refuses a ready skipped head in a repository whose merged pull requests reported no check', async () => {
    const github = fakeGitHub({ 'pr view': [open, skippedHead, skippedHead], 'pr checks': [{ ok: true, output: '' }, { ok: true, output: '' }], 'pr list': [{ ok: true, output: '0 0' }], 'api --hostname': [files, ciOnly, ciOnly, everyChange] });
    expect(await run(github.ports, '12')).toEqual({ ok: false, output: 'only skipped checks on abc123 a minute on, and .github/workflows/ci.yml should run on it; 12 is not merged' });
    expect(merges(github)).toBe(0);
  });

  it('passes a ready pull request whose checks still all skip when no workflow takes its files', async () => {
    const github = fakeGitHub({ 'pr view': [open, skippedHead, skippedHead], 'pr checks': [{ ok: true, output: '' }, { ok: true, output: '' }], 'pr list': [{ ok: true, output: '40 0' }], 'api --hostname': [files, ciOnly, ciOnly, docsIgnored, docsIgnored], 'pr merge': [{ ok: true, output: '' }] });
    expect(await run(github.ports, '12')).toMatchObject({ ok: true, output: passes });
  });

  // Seen in review: pr ready, then pr land at once; the watch ends before the new run registers.
  it('watches again when a check is still queued once the watch ends', async () => {
    const queued = JSON.stringify([{ __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'SKIPPED' }, { __typename: 'CheckRun', status: 'IN_PROGRESS', conclusion: '' }]);
    const ran = JSON.stringify([{ __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'SKIPPED' }, { __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'SUCCESS' }]);
    const github = fakeGitHub({ 'pr view': [open, { ok: true, output: `${open.output} false ${queued}` }, { ok: true, output: `${open.output} false ${ran}` }], 'pr checks': [{ ok: true, output: '' }, { ok: true, output: '' }], 'pr merge': [{ ok: true, output: '' }] });
    expect(await run(github.ports, '12')).toMatchObject({ ok: true, output: door === 'pr land' ? 'merged 12 at abc123' : 'checks passed on abc123' });
    expect(github.asked.filter((each) => each.startsWith('pr checks'))).toHaveLength(2);
    expect(github.waited).toEqual([NO_CHECKS_WAIT_MS]);
  });

  // Seen: new-crm, a run queued behind the one self-hosted runner reported no check, and the wait
  // said CI never started; the session toggled draft and ready, which cancelled the run.
  it('keeps waiting while a workflow run on the head is queued and has reported no check', async () => {
    const queuedRun = { ok: true, output: '1\n' };
    const github = fakeGitHub({ 'pr view': [open, open, open, open], 'pr checks': [none, none, { ok: true, output: '' }], 'pr list': [{ ok: true, output: '40 0' }], 'api --hostname': [files, listed, listed, everyChange], 'run list': [queuedRun, queuedRun, { ok: true, output: '0\n' }], 'pr merge': [{ ok: true, output: '' }] });
    expect(await run(github.ports, '12')).toMatchObject({ ok: true, output: door === 'pr land' ? 'merged 12 at abc123' : 'checks passed on abc123' });
    expect(github.asked).toContain('run list --repo github.com/acme/api --commit abc123 --json status -q [.[] | select(.status != "completed")] | length');
    // Only the run is asked after each minute it stays queued.
    expect(github.asked.filter((each) => each.startsWith('pr checks'))).toHaveLength(3);
    expect(github.waited).toEqual([NO_CHECKS_WAIT_MS, NO_CHECKS_WAIT_MS, NO_CHECKS_WAIT_MS]);
  });

  // Every workflow is read at both ends: a release or cron one the pull request changes runs on neither.
  it.each([
    ['edits', [listed, listed, srcOnly, release, srcOnly, release]],
    ['deletes', [ciOnly, listed, srcOnly, srcOnly, release]],
  ])('passes it when it %s a workflow no pull request starts', async (_what, workflows) => {
    const editsRelease = { ok: true, output: '.github/workflows/release.yml' };
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, none], 'pr list': [{ ok: true, output: '40 0' }], 'api --hostname': [editsRelease, ...workflows], 'pr merge': [{ ok: true, output: '' }] });
    expect(await run(github.ports, '12')).toMatchObject({ ok: true, output: passes });
    expect(github.asked).toContain('api --hostname github.com repos/acme/api/contents/.github/workflows/release.yml?ref=main -H Accept: application/vnd.github.raw');
  });

  // pull_request_target runs the base branch's copy of the file, so the head's copy alone cannot say it skips.
  it('refuses it when the base copy of a workflow it changes would run', async () => {
    const editsCi = { ok: true, output: 'docs/a.md\n.github/workflows/ci.yml' };
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, none], 'pr list': [{ ok: true, output: '40 0' }], 'api --hostname': [editsCi, ciOnly, ciOnly, srcOnly, everyChange] });
    expect(await run(github.ports, '12')).toEqual({ ok: false, output: 'no checks reported on abc123 a minute on, and .github/workflows/ci.yml should run on it; 12 is not merged' });
    expect(merges(github)).toBe(0);
  });

  // A workflow main gained after the branch was cut is on the base only, and runs on the merge commit.
  it('refuses it when a workflow only the base has would run', async () => {
    const lint = { ok: true, output: '.github/workflows/ci.yml\n.github/workflows/lint.yml' };
    const github = fakeGitHub({ 'pr view': [open, open], 'pr checks': [none, none], 'pr list': [{ ok: true, output: '40 0' }], 'api --hostname': [files, ciOnly, lint, docsIgnored, docsIgnored, everyChange] });
    expect(await run(github.ports, '12')).toEqual({ ok: false, output: 'no checks reported on abc123 a minute on, and .github/workflows/lint.yml should run on it; 12 is not merged' });
    expect(github.asked).toContain('api --hostname github.com repos/acme/api/contents/.github/workflows/lint.yml?ref=main -H Accept: application/vnd.github.raw');
  });
});

describe('landPullRequest handing off a conflict', () => {
  const branchConflicting = { ok: true, output: 'OPEN abc123 main CONFLICTING https://github.com/acme/api/pull/12 fix-it false' };
  const pushed = { ok: true, output: 'OPEN def456 main MERGEABLE https://github.com/acme/api/pull/12 fix-it false' };
  const handOffs = (taken: boolean) => {
    const asked: string[] = [];
    return { asked, handOff: async ({ branch }: { branch: string }, target: string) => { asked.push(`${branch} ${target}`); return taken; } };
  };

  it('hands the conflict to the branch\'s agent, waits for its push and lands that', async () => {
    const github = fakeGitHub({ 'pr view': [branchConflicting, branchConflicting, pushed, pushed, pushed], 'pr checks': [{ ok: true, output: '' }], 'pr merge': [{ ok: true, output: '' }] });
    const { asked, handOff } = handOffs(true);
    expect(await landPullRequest(github.ports, '12', { agent: handOff })).toMatchObject({ ok: true, output: 'merged 12 at def456' });
    expect(asked).toEqual(['fix-it 12']);
    expect(github.asked).toContain('pr merge 12 --merge --match-head-commit def456');
  });

  // Merged or closed by hand while the agent worked: the land starts over and says so.
  it('starts over once the pull request is no longer open', async () => {
    const closed = { ok: true, output: 'CLOSED abc123 main UNKNOWN https://github.com/acme/api/pull/12 fix-it false' };
    const github = fakeGitHub({ 'pr view': [branchConflicting, closed, closed] });
    expect(await landPullRequest(github.ports, '12', { agent: handOffs(true).handOff })).toEqual({ ok: false, output: 'pull request 12 is closed, not open' });
  });

  it('hands nothing off for a pull request gh named no branch for', async () => {
    const { asked, handOff } = handOffs(true);
    expect(await landPullRequest(fakeGitHub({ 'pr view': [conflicting] }).ports, '12', { agent: handOff })).toMatchObject({ ok: false, conflicts: { branch: '' } });
    expect(asked).toEqual([]);
  });

  it('stops at the conflict when no agent took it', async () => {
    const github = fakeGitHub({ 'pr view': [branchConflicting] });
    const { handOff } = handOffs(false);
    expect(await landPullRequest(github.ports, '12', { agent: handOff })).toMatchObject({ ok: false, conflicts: { branch: 'fix-it', sha: 'abc123' } });
    expect(github.waited).toEqual([]);
  });

  it('stops at the conflict when no push comes within the budget', async () => {
    const github = fakeGitHub({ 'pr view': Array.from({ length: 100 }, () => branchConflicting) });
    const { handOff } = handOffs(true);
    expect(await landPullRequest(github.ports, '12', { agent: handOff })).toMatchObject({ ok: false, conflicts: { sha: 'abc123' } });
    expect(github.waited).toHaveLength(NEW_HEAD_WAIT_MS / NEW_HEAD_POLL_MS);
  });

  // One budget for the whole land, so it ends inside the background run rather than an hour per hand-off.
  it('draws every hand-off\'s wait from one budget', async () => {
    const again = { ok: true, output: 'OPEN def456 main CONFLICTING https://github.com/acme/api/pull/12 fix-it false' };
    const minutes = NEW_HEAD_WAIT_MS / NEW_HEAD_POLL_MS;
    const github = fakeGitHub({ 'pr view': [branchConflicting, ...Array.from({ length: minutes - 11 }, () => branchConflicting), again, again, ...Array.from({ length: 100 }, () => again)] });
    const { asked, handOff } = handOffs(true);
    expect(await landPullRequest(github.ports, '12', { agent: handOff })).toMatchObject({ ok: false, conflicts: { sha: 'def456' } });
    expect(asked).toHaveLength(2);
    expect(github.waited).toHaveLength(minutes);
  });

  // A push on the budget's last minute that conflicts again is the answer, not a second hand-off.
  it('hands off no more once the budget is spent', async () => {
    const again = { ok: true, output: 'OPEN def456 main CONFLICTING https://github.com/acme/api/pull/12 fix-it false' };
    const minutes = NEW_HEAD_WAIT_MS / NEW_HEAD_POLL_MS;
    const github = fakeGitHub({ 'pr view': [branchConflicting, ...Array.from({ length: minutes - 1 }, () => branchConflicting), again, again, again] });
    const { asked, handOff } = handOffs(true);
    expect(await landPullRequest(github.ports, '12', { agent: handOff })).toMatchObject({ ok: false, conflicts: { sha: 'def456' } });
    expect(asked).toHaveLength(1);
    expect(github.waited).toHaveLength(minutes);
  });

  // Each push came to conflict again: the land gives up rather than loop.
  it('hands off at most HAND_OFFS times', async () => {
    const heads = Array.from({ length: HAND_OFFS + 1 }, (_, round) => `OPEN sha${round} main CONFLICTING https://github.com/acme/api/pull/12 fix-it false`);
    const github = fakeGitHub({ 'pr view': heads.flatMap((head, round) => [{ ok: true, output: head }, ...(round < HAND_OFFS ? [{ ok: true, output: heads[round + 1] }] : [])]) });
    const { asked, handOff } = handOffs(true);
    expect(await landPullRequest(github.ports, '12', { agent: handOff })).toMatchObject({ ok: false, conflicts: { sha: `sha${HAND_OFFS}` } });
    expect(asked).toHaveLength(HAND_OFFS);
  });
});

describe('conflictLine', () => {
  it('names the files merge-tree found conflicted, and what the worker does', () => {
    const tree = { ok: false, output: 'd42f6e61ad4e0d57aafb840bff3a24b687535dec\nsrc/a.ts\ndocs/b.md\n' };
    expect(conflictLine('github', 'main', tree)).toBe('conflicts with main: src/a.ts, docs/b.md — merge github/main into the branch, resolve, push, and run it again');
  });

  // A fetch that failed, or a git before merge-tree --write-tree: still a conflict, said without the files.
  it('says so when git could not name them', () => {
    expect(conflictLine('origin', 'main', { ok: false, output: 'fatal: couldn\'t find remote ref main' })).toContain('conflicts with main: git could not name the files (fatal');
  });

  // GitHub ignores .gitattributes' merge=union, so it can call conflicting what git merges cleanly.
  it('says plainly when git merges it cleanly', () => {
    expect(conflictLine('origin', 'main', { ok: true, output: 'd42f6e61ad4e0d57aafb840bff3a24b687535dec' })).toBe('GitHub says it conflicts with main, but git merges it cleanly — merge origin/main into the branch, push, and run it again');
  });
});

describe('conflictedFiles', () => {
  const tree = { ok: false, output: 'd42f6e61ad4e0d57aafb840bff3a24b687535dec\nsrc/a.ts\n' };

  it('fetches from the project\'s remote, then merges the fetched base with the head', async () => {
    const { asked, git } = gitAnswering({ ok: true, output: '' }, tree);
    expect(await conflictedFiles(git, '/project', 'github', conflicts)).toBe('conflicts with main: src/a.ts — merge github/main into the branch, resolve, push, and run it again');
    expect(asked).toEqual(['fetch github main abc123', 'merge-tree --write-tree --name-only --no-messages github/main abc123']);
  });

  it('passes a failed fetch on without merging', async () => {
    const asked: string[] = [];
    const git = async (_folder: string, words: string[]) => { asked.push(words[0]); return { ok: false, output: 'fatal: couldn\'t find remote ref main' }; };
    expect(await conflictedFiles(git, '/project', 'origin', conflicts)).toContain('git could not name the files (fatal: couldn\'t find remote ref main)');
    expect(asked).toEqual(['fetch']);
  });

  it('says a git that throws as the line without the files', async () => {
    const git = async () => { throw Object.assign(new Error('spawn git ENOENT'), { code: 'ENOENT' }); };
    expect(await conflictedFiles(git, '/project', 'origin', conflicts)).toContain('git could not name the files (spawn git ENOENT)');
  });
});

describe('pushCleanMerge', () => {
  const treeId = 'd42f6e61ad4e0d57aafb840bff3a24b687535dec';

  it('commits the clean tree onto the head with the base as second parent and pushes it to the branch', async () => {
    const { asked, git } = gitAnswering({ ok: true, output: '' }, { ok: true, output: treeId }, { ok: true, output: 'fed987\n' }, { ok: true, output: '' });
    expect(await pushCleanMerge(git, '/project', 'origin', conflicts)).toEqual({ merge: 'fed987', line: 'merged origin/main into fix-it cleanly at fed987 and pushed it; pull fix-it before pushing to it again' });
    expect(asked.slice(2)).toEqual([`commit-tree ${treeId} -p abc123 -p origin/main -m Merge origin/main into fix-it`, '-c core.hooksPath=/dev/null push --force-with-lease=refs/heads/fix-it:abc123 origin fed987:refs/heads/fix-it']);
  });

  it('leaves a real conflict alone', async () => {
    const { asked, git } = gitAnswering({ ok: true, output: '' }, { ok: false, output: `${treeId}\nsrc/a.ts` });
    expect(await pushCleanMerge(git, '/project', 'origin', conflicts)).toEqual({ line: '' });
    expect(asked).toHaveLength(2);
  });

  // Somebody pushed to the branch since the head was read, or a fork's branch the project's remote has
  // elsewhere or not at all: the lease is refused.
  it('says a refused push, and hands nothing', async () => {
    const { git } = gitAnswering({ ok: true, output: '' }, { ok: true, output: treeId }, { ok: true, output: 'fed987' }, { ok: false, output: '! [rejected] fix-it (stale info)' });
    expect(await pushCleanMerge(git, '/project', 'origin', conflicts)).toEqual({ line: 'git merges origin/main into fix-it cleanly, but the push failed: ! [rejected] fix-it (stale info)' });
    const silent = gitAnswering({ ok: true, output: '' }, { ok: true, output: treeId }, { ok: true, output: 'fed987' }, { ok: false, output: '' });
    expect(await pushCleanMerge(silent.git, '/project', 'origin', conflicts)).toMatchObject({ line: expect.stringContaining('the push failed: no answer') });
  });

  it('says a failed commit without pushing', async () => {
    const { asked, git } = gitAnswering({ ok: true, output: '' }, { ok: true, output: treeId }, { ok: false, output: 'Please tell me who you are.' });
    expect(await pushCleanMerge(git, '/project', 'origin', conflicts)).toMatchObject({ line: expect.stringContaining('committing the merge failed: Please tell me who you are.') });
    expect(asked).toHaveLength(3);
  });
});

describe('resolving a conflict', () => {
  const branchConflicting = { ok: true, output: 'OPEN abc123 main CONFLICTING https://github.com/acme/api/pull/12 fix-it false' };
  const pushed = { ok: true, output: 'OPEN def456 main MERGEABLE https://github.com/acme/api/pull/12 fix-it false' };
  const resolver = (taken: boolean) => {
    const asked: string[] = [];
    return { asked, handOff: async ({ sha }: { sha: string }) => { asked.push(sha); return taken; } };
  };
  const cleanMerge = (pushed: boolean) => async () => (pushed ? 'def456' : undefined);

  it('waits on the head a clean merge pushed', async () => {
    const github = fakeGitHub({ 'pr view': [branchConflicting, pushed, pushed, pushed], 'pr checks': [{ ok: true, output: '' }] });
    expect(await waitOnPullRequest(github.ports, '12', cleanMerge(true))).toEqual({ ok: true, output: 'checks passed on def456', pull: 'a merge of main was pushed to fix-it, so pull fix-it before pushing to it again' });
  });

  // The verdict is the only line read: a failed check after the merge still says to pull first.
  it('says to pull in a failed verdict after a clean merge', async () => {
    const github = fakeGitHub({ 'pr view': [branchConflicting, pushed, pushed, pushed], 'pr checks': [{ ok: false, output: 'test\tfail' }] });
    expect(await waitOnPullRequest(github.ports, '12', cleanMerge(true))).toMatchObject({ output: expect.stringContaining('a check failed on def456'), pull: expect.stringContaining('so pull fix-it') });
  });

  // A real conflict after the clean merge prints its files as the verdict, which still says to pull first.
  it('says to pull in a conflict verdict after a clean merge', async () => {
    const again = { ok: true, output: 'OPEN def456 main CONFLICTING https://github.com/acme/api/pull/12 fix-it false' };
    const github = fakeGitHub({ 'pr view': [branchConflicting, again, again] });
    let merges = 0;
    const once = async () => ((merges += 1) === 1 ? 'def456' : undefined);
    expect(await waitOnPullRequest(github.ports, '12', once)).toMatchObject({ conflicts: { sha: 'def456' }, pull: expect.stringContaining('so pull fix-it') });
  });

  it('lands a clean merge without asking the agent', async () => {
    const github = fakeGitHub({ 'pr view': [branchConflicting, pushed, pushed, pushed], 'pr checks': [{ ok: true, output: '' }], 'pr merge': [{ ok: true, output: '' }] });
    const agent = resolver(true);
    expect(await landPullRequest(github.ports, '12', { cleanMerge: cleanMerge(true), agent: agent.handOff })).toMatchObject({ ok: true, output: 'merged 12 at def456' });
    expect(agent.asked).toEqual([]);
  });

  it('hands the agent a conflict git could not merge cleanly', async () => {
    const github = fakeGitHub({ 'pr view': [branchConflicting, pushed, pushed, pushed], 'pr checks': [{ ok: true, output: '' }], 'pr merge': [{ ok: true, output: '' }] });
    const agent = resolver(true);
    expect(await landPullRequest(github.ports, '12', { cleanMerge: cleanMerge(false), agent: agent.handOff })).toMatchObject({ ok: true });
    expect(agent.asked).toEqual(['abc123']);
  });
});

describe('isNetworkError', () => {
  // Real gh lines: a lost request or answer is tried again, a refusal never.
  it.each([
    ['Post "https://api.github.com/graphql": unexpected EOF', true],
    ['Get "https://api.github.com/repos/o/r": dial tcp: lookup api.github.com: no such host', true],
    ['read tcp 10.0.0.2:5123->140.82.112.6:443: read: connection reset by peer', true],
    ['dial tcp 140.82.112.6:443: connect: connection refused', true],
    ['dial tcp 140.82.112.6:443: i/o timeout', true],
    ['net/http: TLS handshake timeout', true],
    ['error connecting to api.github.com', true],
    ['HTTP 502: Bad Gateway (https://api.github.com/graphql)', true],
    ['GraphQL: Head branch was modified. Review and try the merge again. (mergePullRequest)', false],
    ['HTTP 422: Validation Failed (https://api.github.com/repos/o/r/pulls/12/merge)', false],
    ['Pull request o/r#12 is not mergeable: the merge commit cannot be cleanly created.', false],
    ['test\tfail', false],
    ['integration\tfail\t1m\thttps://ci.example/1\terror connecting to postgres', false],
  ])('%s → %s', (output, expected) => {
    expect(isNetworkError({ ok: false, output })).toBe(expected);
  });

  it('is never a call that succeeded', () => {
    expect(isNetworkError({ ok: true, output: 'Post "https://api.github.com/graphql": unexpected EOF' })).toBe(false);
  });
});

describe('releaseLanded', () => {
  const merged = { ok: true, output: 'merged 12 at abc123', base: 'main', branch: 'fix-it' };
  // The app's answer to `pane landed`, and the branches it was asked about.
  const app = (line: string) => {
    const asked: string[] = [];
    return { asked, landed: async (branch: string) => { asked.push(branch); return line; } };
  };

  it('asks the app to release the worker on the merged branch, and prints what it answers', async () => {
    const answering = app('released 0:2');
    expect(await releaseLanded(answering.landed, merged, false)).toBe('released 0:2');
    expect(answering.asked).toEqual(['fix-it']);
    expect(await releaseLanded(app('kept 0:2: it has the keyboard').landed, merged, false)).toBe('kept 0:2: it has the keyboard');
  });

  it('asks nothing with --keep, for a land that merged nothing, or for one with no branch', async () => {
    const answering = app('released 0:2');
    expect(await releaseLanded(answering.landed, merged, true)).toBe('');
    expect(await releaseLanded(answering.landed, { ok: false, output: 'a check failed' }, false)).toBe('');
    expect(await releaseLanded(answering.landed, { ...merged, branch: '' }, false)).toBe('');
    expect(answering.asked).toEqual([]);
  });
});

// Seen: main called a kept pane empty twice, its `kept` line above the verdict it read.
describe('landedAroundVerdict', () => {
  it('says a kept pane in the verdict, with its reason and what finishes it, and leaves a released one above', () => {
    expect(landedAroundVerdict('released 1:2\nkept 1:1: it has the keyboard', 'merged 12 at abc123')).toBe('released 1:2\nmerged 12 at abc123; kept 1:1 (it has the keyboard); pane finish 1:1 once it is done');
    expect(landedAroundVerdict('', 'merged 12 at abc123')).toBe('merged 12 at abc123');
  });
});
