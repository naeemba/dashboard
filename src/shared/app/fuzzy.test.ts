import { describe, expect, it, vi } from 'vitest';
import { fuzzyScore, markedRuns, ranked } from './fuzzy';

describe('fuzzyScore', () => {
  it('matches letters in order with gaps between them', () => {
    expect(fuzzyScore('dashboard', 'dsb')).not.toBeNull();
    expect(fuzzyScore('dashboard', 'bsd')).toBeNull();
  });

  it('matches everything when the query is empty', () => {
    expect(fuzzyScore('dashboard', '')).toBe(0);
  });

  it('scores a tighter match lower', () => {
    expect(fuzzyScore('dashboard', 'boa')).toBeLessThan(fuzzyScore('dashboard', 'dad') as number);
  });

  it('ignores case and spaces in the query', () => {
    expect(fuzzyScore('/code/API', 'a p i')).toBe(fuzzyScore('/code/api', 'API'));
  });
});

describe('ranked', () => {
  it('keeps every item in order for an empty query and the matches best first otherwise', () => {
    expect(ranked(['low', 'high', 'xhigh'], (each) => each, '')).toEqual(['low', 'high', 'xhigh']);
    const textOf = vi.fn((each: string) => each);
    expect(ranked(['low', 'high'], textOf, '  ')).toEqual(['low', 'high']);
    expect(textOf).not.toHaveBeenCalled();
    expect(ranked(['xhigh', 'low', 'high'], (each) => each, 'hi')).toEqual(['xhigh', 'high']);
  });
  it('orders what the score cannot separate by the tie-break, an empty query included', () => {
    const shorter = (one: string, other: string): number => one.length - other.length;
    expect(ranked(['ab-long', 'ab'], (each) => each, 'ab', shorter)).toEqual(['ab', 'ab-long']);
    expect(ranked(['ab-long', 'ab'], (each) => each, '', shorter)).toEqual(['ab', 'ab-long']);
    expect(ranked(['xaxb', 'ab-long', 'ab'], (each) => each, 'ab', shorter)).toEqual(['ab', 'ab-long', 'xaxb']);
  });
});

describe('markedRuns', () => {
  it('cuts the text where it turns from marked to not', () => {
    expect(markedRuns('page.ts', [0, 1, 5])).toEqual([
      { text: 'pa', marked: true }, { text: 'ge.', marked: false }, { text: 't', marked: true }, { text: 's', marked: false },
    ]);
  });

  it('is one plain run with nothing marked, and nothing for no text', () => {
    expect(markedRuns('a/b', [])).toEqual([{ text: 'a/b', marked: false }]);
    expect(markedRuns('', [0])).toEqual([]);
  });
});
