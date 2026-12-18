import { describe, expect, it } from 'vitest';
import { BUMP_VERSION, CARD_COMMENTS, KEEP_VERSION, REVIEW_LOOP, workPrompt } from './work-prompt';

const cardId = 'fc2bf7b0-1234-4321-8888-aaaaaaaaaaaa';

describe('workPrompt', () => {
  // The command's only word is the card: everything a hand run of /start-task does not need is the
  // app's prose, one choice each, so the skill carries no branch for it (skills-decision-4).
  it('starts /start-task on the card, then names the base, its remote and the version and review chosen', () => {
    const bumped = workPrompt(cardId, true, { remote: 'origin', branch: 'main' }, true).split('\n\n');
    expect(bumped[0]).toBe(`/start-task ${cardId}`);
    expect(bumped[1]).toContain('The base branch is main, on the remote origin.');
    expect(bumped.slice(2)).toEqual([BUMP_VERSION, REVIEW_LOOP, CARD_COMMENTS]);
    const kept = workPrompt(cardId, false, { remote: 'gitlab', branch: 'develop' }, false).split('\n\n');
    expect(kept[1]).toContain('The base branch is develop, on the remote gitlab.');
    // No review: the skill's own wait on CI holds, so the prompt says nothing of it.
    expect(kept.slice(2)).toEqual([KEEP_VERSION, CARD_COMMENTS]);
  });

  it('puts the brief last, after a blank line', () => {
    expect(workPrompt(cardId, false, { remote: 'origin', branch: 'main' }, true, 'the card')).toBe(`${workPrompt(cardId, false, { remote: 'origin', branch: 'main' }, true)}\n\nthe card`);
  });
});
