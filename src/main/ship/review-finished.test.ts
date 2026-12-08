import { describe, expect, it } from 'vitest';
import { answeringPrograms, remoteAt } from '../testing/answering-programs';
import { loopProgressOn, mergeRequestFinishedAtHead, reviewFinished, reviewFinishedAtHead } from './review-finished';

const view = (comments: { body: string; createdAt: string }[], commits: string[]) =>
  JSON.stringify({ comments, commits: commits.map((committedDate) => ({ committedDate })) });

const started = { body: 'Review loop started. Fix commits land here while it runs.', createdAt: '2026-11-16T12:50:00Z' };
const finished = { body: 'Review loop finished: floor-addressed\n\n1 round.', createdAt: '2026-11-16T15:05:00Z' };

describe('reviewFinishedAtHead', () => {
  it('is true when the loop finished after the last commit', () => {
    expect(reviewFinishedAtHead(view([started, finished], ['2026-11-16T12:40:00Z', '2026-11-16T15:00:00Z']))).toBe(true);
  });

  it('is false when a commit is dated after the loop finished', () => {
    expect(reviewFinishedAtHead(view([started, finished], ['2026-11-16T15:00:00Z', '2026-11-16T16:00:00Z']))).toBe(false);
  });

  it('is false while the loop has only started', () => {
    expect(reviewFinishedAtHead(view([started], ['2026-11-16T12:40:00Z']))).toBe(false);
  });

  it('reads the last of two finished loops', () => {
    const again = { body: 'Review loop finished: converged', createdAt: '2026-11-16T17:00:00Z' };
    expect(reviewFinishedAtHead(view([finished, again], ['2026-11-16T16:00:00Z']))).toBe(true);
  });

  it.each([['not json'], ['{}'], ['{"comments":"x"}'], ['{"comments":[null],"commits":[null]}']])('is false for what it cannot read: %s', (text) => {
    expect(reviewFinishedAtHead(text)).toBe(false);
  });
});

// GitLab's notes and commits, as its API names their dates.
const notes = (...said: { body: string; createdAt: string }[]) => JSON.stringify(said.map(({ body, createdAt }) => ({ body, created_at: createdAt })));
const commits = (...dates: string[]) => JSON.stringify(dates.map((committed_date) => ({ committed_date })));

describe('mergeRequestFinishedAtHead', () => {
  it('reads the loop\'s note the way it reads a comment', () => {
    expect(mergeRequestFinishedAtHead(notes(finished, started), commits('2026-11-16T15:00:00Z'))).toBe(true);
    expect(mergeRequestFinishedAtHead(notes(finished), commits('2026-11-16T15:10:00Z'))).toBe(false);
  });

  it('is false for what it cannot read', () => {
    expect(mergeRequestFinishedAtHead('not json', '[]')).toBe(false);
  });
});

describe('reviewFinished', () => {
  const run = (url: string) => answeringPrograms({
    ...remoteAt(url),
    'glab api projects/:id/merge_requests/12/notes': notes(finished),
    'glab api projects/:id/merge_requests/12/commits': commits('2026-11-16T15:00:00Z'),
  });

  it('asks glab on a GitLab project', async () => {
    expect(await reviewFinished(run('git@git.arr.lan:fe/app.git'), '/w', 12, 1000)).toBe(true);
  });

  // gh is not answering here: not knowing starts the review.
  it('is false when the forge cannot answer', async () => {
    expect(await reviewFinished(run('git@github.com:me/app.git'), '/w', 12, 1000)).toBe(false);
  });
});

// A worker merging main into a converged branch: the merge commit is dated after the loop's finish.
describe('reviewFinished after a merge of the base', () => {
  const ghView = JSON.stringify({
    comments: [finished],
    commits: [{ committedDate: '2026-11-16T15:00:00Z', oid: 'work' }, { committedDate: '2026-11-16T16:00:00Z', oid: 'merge' }],
  });
  // The branch added `work` to line 2, before and after main came in; main's own change moved the hunk.
  const branchDiff = (at: string) => `diff --git a/app.ts b/app.ts\nindex ${at}\n--- a/app.ts\n+++ b/app.ts\n@@ -${at} +${at} @@\n-old\n+work`;
  const onBase = { 'git symbolic-ref --short refs/remotes/origin/HEAD': 'origin/main' };
  // `second` is whether the second parent is on the base: git's --is-ancestor fails when it is not.
  const mergeOf = (second: 'base' | 'other', after: string): Record<string, string> => ({
    ...onBase,
    ...(second === 'base' ? { 'git merge-base --is-ancestor merge^2 origin/main': '' } : {}),
    'git merge-base merge^1 merge^2': 'fork',
    'git diff -U0 merge^2 merge': after,
    'git diff -U0 fork merge^1': branchDiff('1,1'),
  });
  const run = (merge: Record<string, string>) => answeringPrograms({ ...remoteAt('git@github.com:me/app.git'), 'gh pr view 12': ghView, ...merge });

  it('reads a clean merge of the base as seen', async () => {
    expect(await reviewFinished(run(mergeOf('base', branchDiff('9,1'))), '/w', 12, 1000)).toBe(true);
  });

  // new-crm #1444: the branch added a block whose last lines match the lines before it, and with
  // main's changes around it git showed the same block starting at those lines instead.
  it('reads the same added lines placed elsewhere by git as seen', async () => {
    const diff = (at: string, lines: string) => `diff --git a/app.json b/app.json\n--- a/app.json\n+++ b/app.json\n@@ -${at},0 +${at},3 @@\n${lines}`;
    const merge = { ...mergeOf('base', diff('3', '+"b": {\n+  x\n+},')), 'git diff -U0 fork merge^1': diff('2', '+  x\n+},\n+"b": {') };
    expect(await reviewFinished(run(merge), '/w', 12, 1000)).toBe(true);
  });

  // The resolution swapped the branch's added lines between two files: each line is read under its own file.
  it('reads added lines moved to another file as new work', async () => {
    const added = (file: string, line: string) => `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n@@ -1,0 +1,1 @@\n+${line}`;
    const twoFiles = (a: string, b: string) => `${added('a.ts', a)}\n${added('b.ts', b)}`;
    expect(await reviewFinished(run({ ...mergeOf('base', twoFiles('y', 'x')), 'git diff -U0 fork merge^1': twoFiles('x', 'y') }), '/w', 12, 1000)).toBe(false);
  });

  // The worker took main's side of a conflict: the merge's combined diff is empty, the branch's change is gone.
  it('reads a conflict resolved by taking the base\'s side as new work', async () => {
    expect(await reviewFinished(run(mergeOf('base', '')), '/w', 12, 1000)).toBe(false);
  });

  // Both sides edited the same line and the worker kept both: the branch's `-old` is gone from the diff.
  it('reads a resolution that keeps both sides of an edited line as new work', async () => {
    const keptBoth = 'diff --git a/app.ts b/app.ts\nindex 9,0\n--- a/app.ts\n+++ b/app.ts\n@@ -9,0 +9,1 @@\n+work';
    expect(await reviewFinished(run(mergeOf('base', keptBoth)), '/w', 12, 1000)).toBe(false);
  });

  // Another card's branch merged in cleanly: its code is in the pull request and was never reviewed.
  it('reads a merge of a branch that is not the base as new work', async () => {
    expect(await reviewFinished(run(mergeOf('other', branchDiff('9,1'))), '/w', 12, 1000)).toBe(false);
  });

  // No second parent: an ordinary commit, which git refuses to read as on the base.
  it('reads a commit that is not a merge as new work', async () => {
    expect(await reviewFinished(run(onBase), '/w', 12, 1000)).toBe(false);
  });

  // One with no id cannot be asked about, so it is new work; one with no date is left out.
  it('reads a commit with no id as new work and leaves an undated one out', async () => {
    const view = (commits: object[]) => JSON.stringify({ comments: [finished], commits: [{ committedDate: '2026-11-16T15:00:00Z', oid: 'work' }, ...commits] });
    const asked = (commits: object[]) => reviewFinished(answeringPrograms({ ...remoteAt('git@github.com:me/app.git'), 'gh pr view 12': view(commits) }), '/w', 12, 1000);
    expect(await asked([{ committedDate: '2026-11-16T16:00:00Z' }])).toBe(false);
    expect(await asked([{ oid: 'undated' }])).toBe(true);
  });

  it('reads a clean merge on GitLab by its id', async () => {
    const gitlab = answeringPrograms({
      ...remoteAt('git@git.arr.lan:fe/app.git'),
      'glab api projects/:id/merge_requests/12/notes': notes(finished),
      'glab api projects/:id/merge_requests/12/commits': JSON.stringify([{ committed_date: '2026-11-16T16:00:00Z', id: 'merge' }]),
      'git symbolic-ref --short refs/remotes/origin/HEAD': 'origin/main',
      'git merge-base --is-ancestor merge^2 origin/main': '',
      'git merge-base merge^1 merge^2': 'fork',
      'git diff -U0 merge^2 merge': 'diff --git a/app.ts b/app.ts\n@@ -9,1 +9,1 @@\n+work',
      'git diff -U0 fork merge^1': 'diff --git a/app.ts b/app.ts\n@@ -1,1 +1,1 @@\n+work',
    });
    expect(await reviewFinished(gitlab, '/w', 12, 1000)).toBe(true);
  });
});

// A review whose agent died, asked how far its loop got since it started at 13:00.
describe('loopProgressOn', () => {
  const since = Date.parse('2026-11-16T13:00:00Z');
  const github = (said: object) => answeringPrograms({ ...remoteAt('git@github.com:me/app.git'), 'gh pr view 12 --json comments,reviews': JSON.stringify(said), 'gh api user': 'me\n' });
  const mine = { login: 'me' };
  const ask = (run: ReturnType<typeof answeringPrograms>) => loopProgressOn(run, '/w', 12, since, 1000);

  it('is finished once the loop\'s finish comment is posted after the start', async () => {
    expect(await ask(github({ comments: [started, finished], reviews: [{ submittedAt: '2026-11-16T14:00:00Z', author: mine }] }))).toBe('finished');
  });

  it('is threads once a review is posted after the start, and none before', async () => {
    expect(await ask(github({ comments: [started], reviews: [{ submittedAt: '2026-11-16T14:00:00Z', author: mine }] }))).toBe('threads');
    expect(await ask(github({ comments: [started], reviews: [] }))).toBe('none');
  });

  // A teammate's or a bot's review during the first round is not the loop's threads.
  it('leaves out a review someone else posted', async () => {
    expect(await ask(github({ comments: [started], reviews: [{ submittedAt: '2026-11-16T14:00:00Z', author: { login: 'teammate' } }] }))).toBe('none');
  });

  // An earlier review's finish and threads are not this one's.
  it('leaves out what was posted before the start', async () => {
    const earlier = { ...finished, createdAt: '2026-11-16T12:00:00Z' };
    expect(await ask(github({ comments: [earlier], reviews: [{ submittedAt: '2026-11-16T12:00:00Z', author: mine }] }))).toBe('none');
  });

  it('reads a note on the diff as a thread on GitLab, only its own', async () => {
    const gitlab = (author: string) => answeringPrograms({
      ...remoteAt('git@git.arr.lan:fe/app.git'),
      'glab api user': JSON.stringify({ username: 'me' }),
      'glab api projects/:id/merge_requests/12/notes': JSON.stringify([
        { body: 'Rename it', created_at: '2026-11-16T14:00:00Z', type: 'DiffNote', author: { username: author } },
        { body: started.body, created_at: '2026-11-16T14:00:00Z' },
      ]),
    });
    expect(await ask(gitlab('me'))).toBe('threads');
    expect(await ask(gitlab('teammate'))).toBe('none');
  });

  it('is null when the forge cannot answer', async () => {
    expect(await ask(answeringPrograms(remoteAt('git@github.com:me/app.git')))).toBe(null);
  });
});
