import { describe, expect, it } from 'vitest';
import { fakeGitHub } from '../testing/fake-github';
import { markReviewStarted, STARTED_COMMENT, unmarkReviewStarted } from './review-mark';
import { flight, ports, sweepWith } from './review-flow-fixture';

const said = (output: string) => ({ ok: true, output });
const commented = { 'pr comment': [said('')] };

// Seventeen review sessions spent their first turn on these calls; the app makes them before the start.
describe('markReviewStarted', () => {
  it('marks a ready pull request a draft and posts the start comment', async () => {
    const github = fakeGitHub({ 'pr view': [said('false'), said('false'), said('0')], 'pr ready': [said('')], ...commented });
    expect(await markReviewStarted(github.ports, 12)).toBe('was ready');
    expect(github.asked).toContain('pr ready 12 --undo');
    expect(github.asked).toContain(`pr comment 12 --body ${STARTED_COMMENT}`);
  });

  it('leaves a person\'s draft a draft', async () => {
    const github = fakeGitHub({ 'pr view': [said('true'), said('0')], ...commented });
    expect(await markReviewStarted(github.ports, 12)).toBe('was a draft');
    expect(github.asked.some((each) => each.startsWith('pr ready'))).toBe(false);
  });

  // A gh error prints nothing, which is not a draft: only `true` keeps it one at the close.
  it('says an unread flag or a refused mark, and comments either way', async () => {
    const unread = fakeGitHub({ 'pr view': [{ ok: false, output: 'HTTP 401' }, said('0')], ...commented });
    expect(await markReviewStarted(unread.ports, 12)).toBe('could not read the draft flag');
    const refused = fakeGitHub({ 'pr view': [said('false'), said('false'), said('0')], 'pr ready': [{ ok: false, output: 'HTTP 403' }], ...commented });
    expect(await markReviewStarted(refused.ports, 12)).toBe('could not mark it a draft');
    expect(refused.asked).toContain(`pr comment 12 --body ${STARTED_COMMENT}`);
  });
});

// A start that fails after the mark would leave the draft for the next start to read as a person's.
describe('unmarkReviewStarted', () => {
  it('marks ready again only a pull request the mark made a draft', async () => {
    const marked = fakeGitHub({ 'pr view': [{ ok: true, output: 'OPEN abc main MERGEABLE https://x fix true []' }], 'pr ready': [said('')] });
    await unmarkReviewStarted(marked.ports, 12, 'was ready');
    expect(marked.asked).toContain('pr ready 12');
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
      forgeOf: async () => forge,
      markStarted: async () => { calls.push('mark'); return 'was a draft'; },
      unmarkStarted: async (_path, _number, mark) => { calls.push(`unmark ${mark}`); },
      ...(started ? {} : { startReview: async () => ({ ok: false, message: 'no pane' }) }),
    });
    return { calls, log: made.log, sweep: sweepWith(made.ports) };
  };

  it('marks a GitHub pull request before the agent starts and tells the prompt what it found', async () => {
    const { calls, log, sweep } = marking('github');
    await sweep.run();
    expect(calls).toEqual(['mark']);
    expect(log.started[0].prompt).toContain('the app found it a draft already');
  });

  it('undoes the mark when the start fails, and makes none on GitLab', async () => {
    const failed = marking('github', false);
    await failed.sweep.run();
    expect(failed.calls).toEqual(['mark', 'unmark was a draft']);
    const gitlab = marking('gitlab');
    await gitlab.sweep.run();
    expect(gitlab.calls).toEqual([]);
  });
});
