import { describe, expect, it } from 'vitest';
import { diffChunks, guessedHeight, placeRows } from './diff-chunks';
import type { DiffRow, SplitPlace } from './diff-rows';

const line: DiffRow = { kind: 'line', line: { kind: 'same', text: '', before: 1, after: 1 } };
const comment = { kind: 'comment', comment: {}, span: '1' } as DiffRow;
const full = (rows: readonly DiffRow[]): SplitPlace[] => rows.map((_row, index) => ({ full: index }));
const cut = (rows: readonly DiffRow[], size: number): number[][] => diffChunks(rows, full(rows), size).map((places) => places.flatMap(placeRows));

describe('diffChunks', () => {
  it('cuts a diff into stretches of so many lines, the last one shorter', () => {
    expect(cut([line, line, line, line, line], 2)).toEqual([[0, 1], [2, 3], [4]]);
    expect(cut([], 2)).toEqual([[]]);
  });

  it('keeps every line in its stretch when a comment is written, the comment with its line', () => {
    expect(cut([line, line, comment, line, line], 2)).toEqual([[0, 1, 2], [3, 4]]);
    expect(cut([comment, line, line, line], 2)).toEqual([[0, 1, 2], [3]]);
  });

  it('counts a pair side by side as one line', () => {
    const rows = [line, line, line];
    expect(diffChunks(rows, [{ left: 0, right: 1 }, { left: null, right: 2 }], 1)).toEqual([[{ left: 0, right: 1 }], [{ left: null, right: 2 }]]);
  });
});

it('names the rows a place draws', () => {
  expect(placeRows({ full: 3 })).toEqual([3]);
  expect(placeRows({ left: 1, right: null })).toEqual([1]);
  expect(placeRows({ left: 1, right: 4 })).toEqual([1, 4]);
});

it('guesses a height that grows with the lines', () => {
  expect(guessedHeight(full([line, line]))).toBe(2 * guessedHeight(full([line])));
});
