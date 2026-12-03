import { describe, expect, it } from 'vitest';
import { fakeGitHub } from '../testing/fake-github';
import { commentReviewStarted, markReviewStarted, STARTED_COMMENT, unmarkReviewStarted } from './review-mark';
import { flight, ports, sweepWith } from './review-flow-fixture';

const said = (output: string) => ({ ok: true, output });

// Seventeen review sessions spent their first turn on these calls; the app makes them before the start.
describe('markReviewStarted', () => {
  it('marks a ready pull request a draft', async () => {
    const github = fakeGitHub({ 'pr view': [said('false')], 'pr ready': [said('')] });
    expect(await markReviewStarted(github.ports, 12)).toBe('was ready');
    expect(github.asked).toContain('pr ready 12 --undo');
  });

  it('leaves a person\'s draft a draft', async () => {
    const github = fakeGitHub({ 'pr view': [said('true')] });
    expect(await markReviewStarted(github.ports, 12)).toBe('was a draft');
    expect(github.asked.some((each) => each.startsWith('pr ready'))).toBe(false);
  });

  // A gh error prints nothing, which is not a draft: only `true` keeps it one at the close.
  it('says an unread flag or a refused mark', async () => {
    const unread = fakeGitHub({ 'pr view': [{ ok: false, output: 'HTTP 401' }] });
    expect(await markReviewStarted(unread.ports, 12)).toBe('could not read the draft flag');
    const refused = fakeGitHub({ 'pr view': [said('false')], 'pr ready': [{ ok: false, output: 'HTTP 403' }] });
    expect(await markReviewStarted(refused.ports, 12)).toBe('could not mark it a draft');
  });

  // A mark that threw is a mark not known to be made, never an unread flag taken for a person's draft.
  it('says a mark that threw is not made', async () => {
    const github = fakeGitHub({ 'pr view': [said('false')] });
    const throwing = { ...github.ports, gh: async (words: string[]) => (words[1] === 'ready' ? Promise.reject(new Error('killed')) : github.ports.gh(words)) };
    expect(await markReviewStarted(throwing, 12)).toBe('could not mark it a draft');
  });
});

describe('commentReviewStarted', () => {
  it('posts the start comment, and lets a post that threw go', async () => {
    const github = fakeGitHub({ 'pr view': [said('0'), said('1')], 'pr comment': [said('')] });
    await commentReviewStarted(github.ports, 12);
    expect(github.asked).toContain(`pr comment 12 --body ${STARTED_COMMENT}`);
    await expect(commentReviewStarted({ ...github.ports, gh: () => Promise.reject(new Error('killed')) }, 12)).resolves.toBeUndefined();
  });
});

// A start that fails after the mark would leave the draft for the next start to read as a person's.
describe('unmarkReviewStarted', () => {
  it('marks ready again only a pull request the mark made a draft', async () => {
    // A plain ready: no mergeability read, since it only puts back what was there.
    const marked = fakeGitHub({ 'pr ready': [said('')] });
    await unmarkReviewStarted(marked.ports, 12, 'was ready');
    expect(marked.asked).toEqual(['pr ready 12']);
    const drafted = fakeGitHub({});
    await unmarkReviewStarted(drafted.ports, 12, 'was a draft');
    expect(drafted.asked).toEqual([]);
  });
});

// The mark is made last before the agent starts, its finding handed to the prompt, and undone when the
// start fails; GitLab's /mr-loop has no such step.
describe('a review start', () => {
  const marking = (forge: 'github' | 'gitlab', started = true) => {
    const { entry } = flight(12);
    const calls: string[] = [];
    const made = ports(entry, {
      queue: async (_key, run) => { calls.push('queued'); const answer = await run(); calls.push('dequeued'); return answer; },
      forgeOf: async () => forge,
      markStarted: async () => { calls.push('mark'); return 'was a draft'; },
      unmarkStarted: async (_path, _number, mark) => { calls.push(`unmark ${mark}`); },
      commentStarted: async () => { calls.push('comment'); },
      ...(started ? {} : { startReview: async () => ({ ok: false, message: 'no pane' }) }),
    });
    return { calls, log: made.log, sweep: sweepWith(made.ports) };
  };

  // Outside the worktree queue: gh's retries there held every ship in the project for minutes.
  it('marks a GitHub pull request after the swap and before the agent starts, and tells the prompt what it found', async () => {
    const { calls, log, sweep } = marking('github');
    await sweep.run();
    expect(calls).toEqual(['queued', 'dequeued', 'mark', 'comment']);
    expect(log.started[0].prompt).toContain('the app found it a draft already');
  });

  it('undoes the mark and posts no comment when the start fails, and makes neither on GitLab', async () => {
    const failed = marking('github', false);
    await failed.sweep.run();
    expect(failed.calls).toEqual(['queued', 'dequeued', 'mark', 'unmark was a draft']);
    const gitlab = marking('gitlab');
    await gitlab.sweep.run();
    expect(gitlab.calls).toEqual(['queued', 'dequeued']);
  });

  // An awaited comment held the start notice and the queue's starting slot through gh's retries.
  it('answers the start without waiting for the start comment', async () => {
    const { entry } = flight(12);
    const made = ports(entry, { forgeOf: async () => 'github', markStarted: async () => 'was ready', commentStarted: () => new Promise(() => undefined) });
    await sweepWith(made.ports).run();
    expect(made.log.started).toHaveLength(1);
  });
});
