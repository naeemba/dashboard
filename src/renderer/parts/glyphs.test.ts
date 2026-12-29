import { describe, expect, it } from 'vitest';
import { newColumn, PRIORITIES } from '../../shared/board/board';
import { columnGlyph, priorityGlyph } from './glyphs';
import { rowDigit } from './select';
import type { ColumnType } from '../../shared/board/column-type';

const lit = (priority: (typeof PRIORITIES)[number]) => priorityGlyph(priority).nodes.filter(([, attributes]) => attributes.opacity === 1).length;

const glyphOf = (column: string, type?: ColumnType) => columnGlyph(newColumn(column, [], type && { type }));

describe('glyphs', () => {
  it('fills one more bar for each step of priority, and draws urgent as a square of its own colour', () => {
    expect([lit('low'), lit('medium'), lit('high')]).toEqual([1, 2, 3]);
    expect(priorityGlyph('urgent').colour).toBe('urgent');
  });

  it('fills the circle as a card moves along, and draws the two ends solid', () => {
    const shareOf = (column: string) => Number.parseFloat(String(glyphOf(column).nodes[1]?.[1]['stroke-dasharray'])) / (4 * Math.PI);
    expect(['Ship', 'Doing', 'Review'].map(shareOf)).toEqual([0.25, 0.5, 0.75]);
    for (const end of ['Done', 'Cancelled']) expect(glyphOf(end).nodes[0][1].fill).toBe('currentColor');
    expect([glyphOf('Shipped', 'finished'), glyphOf('Dropped', 'cancelled')]).toEqual([glyphOf('Done'), glyphOf('Cancelled')]);
  });

  it('reads a column whatever its case, and one it does not know by its type', () => {
    expect(glyphOf(' doing ')).toEqual(glyphOf('Doing'));
    expect(glyphOf('Building', 'in progress')).toEqual(glyphOf('Doing'));
    expect(glyphOf('Ideas', 'not started')).toEqual(glyphOf('Todo'));
    expect(glyphOf('Ideas', 'not started').nodes).toHaveLength(1);
  });
});

describe('rowDigit', () => {
  it('numbers the first nine rows and no more', () => {
    expect([rowDigit(0), rowDigit(8), rowDigit(9)]).toEqual(['1', '9', undefined]);
  });
});
