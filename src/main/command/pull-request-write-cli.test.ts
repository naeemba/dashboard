import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { projectRoot } from '../board/board-store';
import { fakeGitHub } from '../testing/fake-github';
import { temporaryFolder } from '../testing/temporary-folder';
import { gitHubFolder, MERGEABILITY_WAITS_MS, parseWriteCommand, readCommentBody, writePullRequest } from './pull-request-write-cli';

const badGateway = { ok: false, output: 'non-200 OK status code: 502 Bad Gateway body: ""' };
const lost = { ok: false, output: 'Post "https://api.github.com/graphql": unexpected EOF' };
const none = { ok: false, output: 'no pull requests found for branch "fix-it"' };
const url = 'https://github.com/acme/api/pull/12';
const tries = (github: { asked: string[] }, verb: string) => github.asked.filter((each) => each.startsWith(`pr ${verb}`)).length;

describe('readCommentBody', () => {
  it('reads a --body-file into the body, and leaves every other write as it is', async () => {
    const read = async (file: string) => `text of ${file}`;
    await expect(readCommentBody({ verb: 'comment', target: '12', bodyFile: 'x.md' }, read)).resolves.toEqual({ verb: 'comment', target: '12', body: 'text of x.md' });
    await expect(readCommentBody({ verb: 'comment', target: '12', body: 'hi' }, read)).resolves.toEqual({ verb: 'comment', target: '12', body: 'hi' });
  });
});

describe('parseWriteCommand', () => {
  it('reads each verb and refuses what it cannot', () => {
    expect(parseWriteCommand('create', ['--title', 'x'])).toEqual({ ok: true, write: { verb: 'create', words: ['--title', 'x'] } });
    expect(parseWriteCommand('ready', ['12'])).toEqual({ ok: true, write: { verb: 'ready', target: '12', undo: false } });
    expect(parseWriteCommand('comment', ['--body', 'hi', '12'])).toEqual({ ok: true, write: { verb: 'comment', target: '12', body: 'hi' } });
    expect(parseWriteCommand('comment', ['12', '-b', 'hi'])).toEqual({ ok: true, write: { verb: 'comment', target: '12', body: 'hi' } });
    expect(parseWriteCommand('comment', ['12', '--body=hi'])).toEqual({ ok: true, write: { verb: 'comment', target: '12', body: 'hi' } });
    expect(parseWriteCommand('ready', [])).toMatchObject({ ok: false });
    expect(parseWriteCommand('ready', ['--help'])).toMatchObject({ ok: false });
    expect(parseWriteCommand('comment', ['12'])).toMatchObject({ ok: false });
    expect(parseWriteCommand('comment', ['12', '13', '-b', 'hi'])).toMatchObject({ ok: false });
    // A worker's `pr comment 1347 --body-file /tmp/x.md` was refused three times.
    expect(parseWriteCommand('comment', ['1347', '--body-file', '/tmp/x.md'])).toEqual({ ok: true, write: { verb: 'comment', target: '1347', bodyFile: '/tmp/x.md' } });
    expect(parseWriteCommand('comment', ['12', '-F', '-'])).toEqual({ ok: true, write: { verb: 'comment', target: '12', bodyFile: '-' } });
    expect(parseWriteCommand('comment', ['12', '-b', 'hi', '-F', 'x.md'])).toMatchObject({ ok: false });
    expect(parseWriteCommand('create', ['-R', 'acme/api', '--fill'])).toMatchObject({ ok: false });
    expect(parseWriteCommand('create', ['--repo=acme/api', '-H', 'fix-it'])).toMatchObject({ ok: true });
  });
});

describe('gitHubFolder', () => {
  // A project that does not commit .dashboard/ keeps its board in the checkout, so projectRoot answers
  // a worker's worktree with the checkout, on another branch than the one the worker pushed.
  it('runs create in the worktree it was called from, and the verbs that name a pull request in the project', () => {
    const checkout = temporaryFolder('checkout-');
    mkdirSync(join(checkout, '.git', 'worktrees', 'card'), { recursive: true });
    const worktree = temporaryFolder('worktree-');
    writeFileSync(join(worktree, '.git'), `gitdir: ${join(checkout, '.git', 'worktrees', 'card')}\n`);
    const project = projectRoot(worktree) ?? '';
    expect(project).toBe(checkout);
    const folders = { here: worktree, project, named: false };
    expect(gitHubFolder('create', folders)).toEqual({ ok: true, folder: worktree });
    for (const verb of ['ready', 'comment', 'wait', 'land']) expect(gitHubFolder(verb, folders)).toEqual({ ok: true, folder: checkout });
    expect(gitHubFolder('create', { ...folders, named: true })).toMatchObject({ ok: false });
    expect(gitHubFolder('ready', { ...folders, named: true })).toEqual({ ok: true, folder: checkout });
  });
});

describe('pr create', () => {
  it('prints the branch\'s open pull request instead of opening a second', async () => {
    const github = fakeGitHub({ 'pr view': [{ ok: true, output: url }] });
    expect(await writePullRequest(github.ports, { verb: 'create', words: [] })).toEqual({ ok: true, output: `${url}\nalready open for this branch` });
    expect(tries(github, 'create')).toBe(0);
  });

  it('after a 502 that opened it, prints it rather than trying again', async () => {
    const github = fakeGitHub({ 'pr view': [none, { ok: true, output: url }], 'pr create': [badGateway] });
    expect(await writePullRequest(github.ports, { verb: 'create', words: ['--fill'] })).toMatchObject({ ok: true, output: expect.stringContaining(url) });
    expect(tries(github, 'create')).toBe(1);
  });

  it('tries again after a 502 that opened nothing', async () => {
    const github = fakeGitHub({ 'pr view': [none, none], 'pr create': [badGateway, { ok: true, output: url }] });
    expect(await writePullRequest(github.ports, { verb: 'create', words: [] })).toEqual({ ok: true, output: url });
  });

  it('never tries again while the look is lost too, and says so at the end', async () => {
    const github = fakeGitHub({ 'pr view': [none, ...Array.from({ length: 10 }, () => lost)], 'pr create': [lost] });
    expect(await writePullRequest(github.ports, { verb: 'create', words: [] })).toMatchObject({ ok: false, output: expect.stringContaining('look before running it again') });
    expect(tries(github, 'create')).toBe(1);
  });

  it('looks at the --head branch in the --repo it is opened for, not the folder\'s', async () => {
    const github = fakeGitHub({ 'pr view': [{ ok: true, output: url }] });
    await writePullRequest(github.ports, { verb: 'create', words: ['-H', 'fix-it', '-R', 'acme/api', '--fill'] });
    await writePullRequest(github.ports, { verb: 'create', words: ['--head=fix-it', '--repo=acme/api'] });
    expect(github.asked[0]).toMatch(/^pr view fix-it --repo acme\/api --json/);
    expect(github.asked[1]).toMatch(/^pr view fix-it --repo acme\/api --json/);
  });

  it('passes a refusal through', async () => {
    const github = fakeGitHub({ 'pr view': [none], 'pr create': [{ ok: false, output: 'must first push the current branch' }] });
    expect(await writePullRequest(github.ports, { verb: 'create', words: [] })).toEqual({ ok: false, output: 'must first push the current branch' });
  });
});

describe('pr ready', () => {
  const head = (mergeable: string, draft: boolean) => ({ ok: true, output: `OPEN abc123 main ${mergeable} ${url} fix-it ${String(draft)} []` });

  it('says a ready pull request is ready already', async () => {
    const github = fakeGitHub({ 'pr view': [head('MERGEABLE', false)] });
    expect(await writePullRequest(github.ports, { verb: 'ready', target: '12', undo: false })).toEqual({ ok: true, output: '12 is ready for review already' });
    expect(tries(github, 'ready')).toBe(0);
  });

  it('says a ready pull request is ready already without waiting on GitHub to work out its mergeability', async () => {
    const github = fakeGitHub({ 'pr view': [head('UNKNOWN', false)] });
    expect(await writePullRequest(github.ports, { verb: 'ready', target: '12', undo: false })).toEqual({ ok: true, output: '12 is ready for review already' });
    expect(github.waited).toEqual([]);
    expect(tries(github, 'ready')).toBe(0);
  });

  it('marks a draft ready, and a 502 that did is done', async () => {
    const github = fakeGitHub({ 'pr view': [head('MERGEABLE', true), { ok: true, output: 'false' }], 'pr ready': [badGateway] });
    expect(await writePullRequest(github.ports, { verb: 'ready', target: '12', undo: false })).toEqual({ ok: true, output: '12 is ready for review' });
  });

  // new-crm #1353: marked ready after main moved under it, so its merge of main came after CI and a draft.
  it('refuses a draft GitHub says conflicts, with its base and head for the files', async () => {
    const github = fakeGitHub({ 'pr view': [head('CONFLICTING', true)] });
    expect(await writePullRequest(github.ports, { verb: 'ready', target: '12', undo: false }))
      .toEqual({ ok: false, output: '12 conflicts with main', conflicts: { base: 'main', sha: 'abc123', branch: 'fix-it' } });
    expect(tries(github, 'ready')).toBe(0);
  });

  it('marks it when the read fails, and gh answers for the pull request', async () => {
    const github = fakeGitHub({ 'pr view': [none], 'pr ready': [none] });
    expect(await writePullRequest(github.ports, { verb: 'ready', target: '12', undo: false })).toEqual(none);
  });

  it('reads a draft GitHub has not worked out again, and refuses it once it conflicts', async () => {
    const github = fakeGitHub({ 'pr view': [head('UNKNOWN', true), head('CONFLICTING', true)] });
    expect(await writePullRequest(github.ports, { verb: 'ready', target: '12', undo: false })).toMatchObject({ ok: false, output: '12 conflicts with main' });
    expect(github.waited).toEqual([MERGEABILITY_WAITS_MS[0]]);
    expect(tries(github, 'ready')).toBe(0);
  });

  it('marks a draft whose mergeability GitHub has still not worked out after the reads run out', async () => {
    const unknown = Array.from({ length: MERGEABILITY_WAITS_MS.length + 1 }, () => head('UNKNOWN', true));
    const github = fakeGitHub({ 'pr view': unknown, 'pr ready': [{ ok: true, output: 'marked ready' }] });
    expect(await writePullRequest(github.ports, { verb: 'ready', target: '12', undo: false })).toEqual({ ok: true, output: 'marked ready' });
    expect(github.waited).toEqual(MERGEABILITY_WAITS_MS);
  });

  it('with --undo, says a draft is a draft already', async () => {
    const github = fakeGitHub({ 'pr view': [{ ok: true, output: 'true' }] });
    expect(await writePullRequest(github.ports, { verb: 'ready', target: '12', undo: true })).toEqual({ ok: true, output: '12 is a draft already' });
  });

  it('with --undo, makes it a draft', async () => {
    const github = fakeGitHub({ 'pr view': [{ ok: true, output: 'false' }], 'pr ready': [{ ok: true, output: 'converted to draft' }] });
    expect(await writePullRequest(github.ports, { verb: 'ready', target: '12', undo: true })).toEqual({ ok: true, output: 'converted to draft' });
    expect(github.asked).toContain('pr ready 12 --undo');
  });
});

describe('pr comment', () => {
  const count = (comments: number) => ({ ok: true, output: String(comments) });

  it('posts without looking first, and a lost post that landed is not posted twice', async () => {
    const github = fakeGitHub({ 'pr view': [count(3), { ok: true, output: '["Review loop started\\n","a reply"]' }], 'pr comment': [lost] });
    expect(await writePullRequest(github.ports, { verb: 'comment', target: '12', body: 'Review loop started' })).toEqual({ ok: true, output: 'commented on 12' });
    expect(tries(github, 'comment')).toBe(1);
    expect(github.asked).toContain('pr view 12 --json comments -q .comments[3:] | map(.body)');
  });

  // A re-run loop posts the line its last run started with, so the last comment says nothing about
  // this post.
  it('posts again when the lost one is not among the comments since, even with an earlier one the same', async () => {
    const github = fakeGitHub({ 'pr view': [count(3), { ok: true, output: '[]' }], 'pr comment': [lost, { ok: true, output: `${url}#issuecomment-1` }] });
    expect(await writePullRequest(github.ports, { verb: 'comment', target: '12', body: 'Review loop started' })).toEqual({ ok: true, output: `${url}#issuecomment-1` });
    expect(tries(github, 'comment')).toBe(2);
  });

  it('posts nothing when the comments cannot be counted', async () => {
    const github = fakeGitHub({ 'pr view': [{ ok: false, output: 'no pull requests found' }] });
    expect(await writePullRequest(github.ports, { verb: 'comment', target: '12', body: 'hi' })).toEqual({ ok: false, output: 'no pull requests found' });
    expect(tries(github, 'comment')).toBe(0);
  });

  it('says nothing is posted when the count is lost', async () => {
    const github = fakeGitHub({ 'pr view': Array.from({ length: 10 }, () => lost) });
    expect(await writePullRequest(github.ports, { verb: 'comment', target: '12', body: 'hi' })).toMatchObject({ ok: false, output: expect.stringContaining('nothing is posted, run it again') });
    expect(tries(github, 'comment')).toBe(0);
  });
});
