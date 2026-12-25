import { describe, expect, it } from 'vitest';
import { lineDiff } from './line-diff';

describe('lineDiff', () => {
  it('keeps one unchanged line either side of the change', () => {
    expect(lineDiff('a\nb\nc\nd', 'a\nb\nX\nd')).toEqual([
      { sign: ' ', text: 'b' },
      { sign: '-', text: 'c' },
      { sign: '+', text: 'X' },
      { sign: ' ', text: 'd' },
    ]);
  });

  it('shows a pure insertion as added lines only', () => {
    expect(lineDiff('a\nc', 'a\nb\nc')).toEqual([
      { sign: ' ', text: 'a' },
      { sign: '+', text: 'b' },
      { sign: ' ', text: 'c' },
    ]);
  });

  it('shows two edits far apart as two runs, not everything between them', () => {
    expect(lineDiff('a\nb\nc\nd\ne\nf\ng', 'A\nb\nc\nd\ne\nf\nG')).toEqual([
      { sign: '-', text: 'a' },
      { sign: '+', text: 'A' },
      { sign: ' ', text: 'b' },
      { sign: '…', text: '' },
      { sign: ' ', text: 'f' },
      { sign: '-', text: 'g' },
      { sign: '+', text: 'G' },
    ]);
  });

  it('shows an unchanged line between two changes once, with no gap', () => {
    expect(lineDiff('a\nb\nc', 'A\nb\nC')).toEqual([
      { sign: '-', text: 'a' },
      { sign: '+', text: 'A' },
      { sign: ' ', text: 'b' },
      { sign: '-', text: 'c' },
      { sign: '+', text: 'C' },
    ]);
  });

  it('shows a lone unchanged line between two runs rather than a gap row in its place', () => {
    expect(lineDiff('a\nb\nc\nd\ne', 'A\nb\nc\nd\nE').map((line) => line.sign)).toEqual(['-', '+', ' ', ' ', ' ', '-', '+']);
  });

  it('shows one changed line of a long edit as that line alone, with its context', () => {
    const lines = Array.from({ length: 1001 }, (_, index) => `line ${index}`);
    const changed = lines.map((line, index) => (index === 500 ? 'changed' : line));
    expect(lineDiff(lines.join('\n'), changed.join('\n'))).toEqual([
      { sign: ' ', text: 'line 499' },
      { sign: '-', text: 'line 500' },
      { sign: '+', text: 'changed' },
      { sign: ' ', text: 'line 501' },
    ]);
  });

  it('shows a changed middle too big to compare as all removed, then all added', () => {
    const old = ['kept', ...Array.from({ length: 1000 }, (_, index) => `old ${index}`)];
    const next = [...Array.from({ length: 1000 }, (_, index) => `new ${index}`), 'kept'];
    expect(lineDiff(old.join('\n'), next.join('\n'))).toEqual([
      ...old.map((text) => ({ sign: '-', text })),
      ...next.map((text) => ({ sign: '+', text })),
    ]);
  });

  it('shows a one-line replacement with no context', () => {
    expect(lineDiff('old', 'new')).toEqual([{ sign: '-', text: 'old' }, { sign: '+', text: 'new' }]);
  });
});
