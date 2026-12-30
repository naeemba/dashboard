import { describe, expect, it } from 'vitest';
import { agentWorkPrompt, BUMP_VERSION, CARD_COMMENTS, KEEP_VERSION, OPEN_PULL_REQUEST, openMergeRequest, REVIEW_LOOP, WAIT_ON_CI, workPrompt } from './work-prompt';
import { LONG_RUNS } from '../skills/background-runs';

const cardId = 'fc2bf7b0-1234-4321-8888-aaaaaaaaaaaa';

describe('workPrompt', () => {
  it('says the work in plain words, with the card, the base, its remote and the version and review chosen', () => {
    const bumped = workPrompt(cardId, true, { remote: 'origin', branch: 'main' }, 'github', true);
    expect(bumped).toContain(`for card ${cardId}`);
    expect(bumped).toContain('The base branch is main, on the remote origin.');
    for (const part of [LONG_RUNS, BUMP_VERSION, OPEN_PULL_REQUEST, REVIEW_LOOP, CARD_COMMENTS]) expect(bumped).toContain(part);
    expect(bumped).not.toContain(WAIT_ON_CI);
    expect(bumped).not.toContain('glab mr create');
    const kept = workPrompt(cardId, false, { remote: 'gitlab', branch: 'develop' }, 'gitlab', false);
    expect(kept).toContain('The base branch is develop, on the remote gitlab.');
    for (const part of [KEEP_VERSION, WAIT_ON_CI]) expect(kept).toContain(part);
    expect(kept).not.toContain(REVIEW_LOOP);
    expect(kept).toContain('`glab mr create --target-branch develop ');
    expect(kept).not.toContain(OPEN_PULL_REQUEST);
  });

  // skills-decision-7: a slash command or the word itself would send the agent to a skill it may not have.
  it('names no skill', () => {
    for (const reviewLoop of [true, false]) {
      for (const forge of ['github', 'gitlab'] as const) {
        expect(workPrompt(cardId, true, { remote: 'origin', branch: 'main' }, forge, reviewLoop)).not.toMatch(/(^|[\s`(])\/[a-z]|skill/im);
      }
    }
  });

  it('puts the brief last, after a blank line', () => {
    expect(workPrompt(cardId, false, { remote: 'origin', branch: 'main' }, 'github', true, 'the card')).toBe(`${workPrompt(cardId, false, { remote: 'origin', branch: 'main' }, 'github', true)}\n\nthe card`);
  });
});

it('tells an agent of the runner\'s the base, the version and the pull request, the card last', () => {
  const base = { remote: 'gitlab', branch: 'develop' };
  const parts = agentWorkPrompt(true, base, 'gitlab', 'the card').split('\n\n');
  expect(parts).toContain(BUMP_VERSION);
  expect(parts).toContain(openMergeRequest(base));
  expect(parts.at(-1)).toBe('the card');
  expect(parts.join(' ')).toContain('open a pull request against develop');
  expect(agentWorkPrompt(false, base, 'github', '')).toContain(KEEP_VERSION);
});
