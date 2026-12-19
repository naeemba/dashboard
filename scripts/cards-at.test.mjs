import { describe, expect, it } from 'vitest';
import { cardsAt } from './cards-at.mjs';
import { cardToMarkdown } from '../src/main/board/card-file.mjs';

describe('cardsAt', () => {
  // A fake git over a map of the refs it asks for to their output. A ref not in the map throws, as git does.
  const gitOver = (objects) => (...args) => {
    const ref = args.at(-1);
    if (!(ref in objects)) throw new Error(`fatal: Not a valid object name ${ref}`);
    return objects[ref];
  };

  const markdown = (fields) => cardToMarkdown({ notes: '', priority: 'medium', parent: null, order: 1, ...fields });

  it('is an empty board with no tag', () => {
    expect(cardsAt('', 'board', gitOver({}))).toEqual([]);
  });

  it('is an empty board at a tag with no board folder', () => {
    expect(cardsAt('v1', 'board', gitOver({ 'v1^{commit}': '' }))).toEqual([]);
  });

  // Before the move to Markdown and after it, a release compares the same cards (board-decision-11).
  it('reads JSON and Markdown cards in cards/ and in every archive month, and nothing else', () => {
    const git = gitOver({
      'v1:board': 'archive/2026-12/b0000000-done.md\ncards/a.json\ncards/c0000000-open.md\ncards/x.json.broken\ncolumns.json\n',
      'v1:board/cards/a.json': '{"id":"a","column":"Done"}',
      'v1:board/archive/2026-12/b0000000-done.md': markdown({ id: 'b', title: 'Done one', column: 'Done' }),
      'v1:board/cards/c0000000-open.md': markdown({ id: 'c', title: 'Open one', column: 'Doing' }),
    });
    expect(cardsAt('v1', 'board', git).map((card) => [card.id, card.column])).toEqual([['b', 'Done'], ['a', 'Done'], ['c', 'Doing']]);
  });

  it('reads one card from an id in both formats', () => {
    const git = gitOver({
      'v1:board': 'cards/a.json\ncards/a0000000-a.md\n',
      'v1:board/cards/a.json': '{"id":"a","title":"old","updatedAt":"2026-12-01"}',
      'v1:board/cards/a0000000-a.md': markdown({ id: 'a', title: 'new', column: 'Done', updatedAt: '2026-12-02' }),
    });
    expect(cardsAt('v1', 'board', git).map((card) => card.title)).toEqual(['new']);
  });

  it('throws for a tag the clone does not have, rather than listing every Done card', () => {
    expect(() => cardsAt('v9.9.9', 'board', gitOver({ 'v1^{commit}': '', 'v1:board': '' }))).toThrow('v9.9.9');
  });
});
