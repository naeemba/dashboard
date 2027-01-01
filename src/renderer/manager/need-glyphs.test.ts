import { describe, expect, it } from 'vitest';
import { newColumn, type Board } from '../../shared/board/board';
import { columnGlyph, priorityGlyph } from '../parts/glyphs';
import { needGlyphs } from './need-glyphs';

const review = newColumn('Review', [{ id: 'c1', title: 'Fix cart', notes: '', priority: 'high', parent: null }]);
const board: Board = { columns: [newColumn('Todo', []), review] };

describe('needGlyphs', () => {
  it('leads a need about a card, or its pull request, with the priority and column', () => {
    const expected = [priorityGlyph('high'), columnGlyph(review)];
    expect(needGlyphs({ target: { kind: 'card', cardId: 'c1' } }, board)).toEqual(expected);
    expect(needGlyphs({ target: { kind: 'pull-request', cardId: 'c1', url: 'u', pane: null } }, board)).toEqual(expected);
  });

  it('leads a need about a pane or a job with its icon', () => {
    expect(needGlyphs({ target: { kind: 'pane', index: 0 } }, board)).toEqual(['terminal']);
    expect(needGlyphs({ target: { kind: 'job', id: 'j1', log: '/j1.log', pane: null } }, board)).toEqual(['queues']);
  });

  it('leads with the board icon while the card is not known', () => {
    const target = { kind: 'card' as const, cardId: 'gone' };
    expect(needGlyphs({ target }, undefined)).toEqual(['board']);
    expect(needGlyphs({ target }, board)).toEqual(['board']);
  });
});
