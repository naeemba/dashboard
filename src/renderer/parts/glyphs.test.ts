import { describe, expect, it } from 'vitest';
import { CANCELLED_COLUMN, DONE_COLUMN, PRIORITIES } from '../../shared/board/board';
import { columnGlyph, priorityGlyph } from './glyphs';
import { rowDigit } from './select';

const lit = (priority: (typeof PRIORITIES)[number]) => priorityGlyph(priority).nodes.filter(([, attributes]) => attributes.opacity === 1).length;

describe('glyphs', () => {
  it('fills one more bar for each step of priority, and draws urgent as a square of its own colour', () => {
    expect([lit('low'), lit('medium'), lit('high')]).toEqual([1, 2, 3]);
    expect(priorityGlyph('urgent').colour).toBe('urgent');
  });

  it('fills the circle as a card moves along, and draws the two ends solid', () => {
    const shareOf = (column: string) => Number.parseFloat(String(columnGlyph(column).nodes[1]?.[1]['stroke-dasharray'])) / (4 * Math.PI);
    expect(['Ship', 'Doing', 'Review'].map(shareOf)).toEqual([0.25, 0.5, 0.75]);
    for (const end of [DONE_COLUMN, CANCELLED_COLUMN]) expect(columnGlyph(end).nodes[0][1].fill).toBe('currentColor');
  });

  it('reads a column whatever its case, and one it does not know as an empty circle', () => {
    expect(columnGlyph(' doing ')).toEqual(columnGlyph('Doing'));
    expect(columnGlyph('Blocked')).toEqual(columnGlyph('Todo'));
    expect(columnGlyph('Blocked').nodes).toHaveLength(1);
  });
});

describe('rowDigit', () => {
  it('numbers the first nine rows and no more', () => {
    expect([rowDigit(0), rowDigit(8), rowDigit(9)]).toEqual(['1', '9', undefined]);
  });
});
