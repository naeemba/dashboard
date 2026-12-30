import { describe, expect, it } from 'vitest';
import { keptInMemory } from '../testing/kept-state';
import { MOST_RUNS, runCounts } from './run-counts';

const run = { cardId: 'card', column: 'QA' };

describe('runCounts', () => {
  it('keeps the runs and the last fail over a restart', () => {
    const kept = keptInMemory();
    const before = runCounts(kept);
    for (let count = 0; count < MOST_RUNS; count++) before.began(run);
    before.ended(run, 'fail', 'the button is dead');
    const after = runCounts(kept);
    expect(after.isSpent(run)).toBe(true);
    expect(after.ended(run, 'fail', 'the page is blank')).toBe('the button is dead');
  });

  it('does not count the fail of a run during which the person moved the card', () => {
    const counts = runCounts(keptInMemory());
    counts.began(run);
    counts.startOver('card');
    counts.ended(run, 'fail', 'the button is dead');
    counts.began(run);
    expect(counts.ended(run, 'fail', 'the page is blank')).toBeUndefined();
  });

  it("starts over every column of the card the person moved, and no other card's", () => {
    const counts = runCounts(keptInMemory());
    const [review, other] = [{ ...run, column: 'Review' }, { ...run, cardId: 'other' }];
    for (const each of [run, review, other]) {
      counts.began(each);
      counts.ended(each, 'fail', 'the button is dead');
    }
    counts.startOver('card');
    for (const each of [run, review, other]) counts.began(each);
    expect([run, review, other].map((each) => counts.ended(each, 'fail', 'the page is blank'))).toEqual([undefined, undefined, 'the button is dead']);
  });

  it('goes on under the new name of a column, for the cards of that board alone', () => {
    const kept = keptInMemory();
    const before = runCounts(kept);
    const elsewhere = { ...run, cardId: 'elsewhere' };
    for (const each of [run, elsewhere]) for (let count = 0; count < MOST_RUNS; count++) before.began(each);
    before.ended(run, 'fail', 'the button is dead');
    before.renamed(new Set(['card']), 'QA', 'Test');
    const after = runCounts(kept);
    expect([run, { ...run, column: 'Test' }, elsewhere].map(after.isSpent)).toEqual([false, true, true]);
    expect(after.ended({ ...run, column: 'Test' }, 'fail', 'the page is blank')).toBe('the button is dead');
  });
});
