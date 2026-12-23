import { describe, expect, it } from 'vitest';
import { runBoardCommand } from './board-cli';
import { cardToMarkdown, cardFromMarkdown } from './card-file.mjs';
import { allCards, emptyBoard, type Board } from '../../shared/board/board';

let counter = 0;
const makeId = (): string => `id-${(counter += 1)}`;

function after(board: Board, ...words: string[]): Board {
  const result = runBoardCommand(board, words, makeId);
  if (!result.ok) throw new Error(result.message);
  return result.board ?? board;
}

function output(board: Board, ...words: string[]): string {
  const result = runBoardCommand(board, words, makeId);
  return result.ok ? result.output : `refused: ${result.message}`;
}

function planned(): Board {
  let board = after(emptyBoard(), 'add', 'Alpha work', '--milestone', 'v3/alpha');
  board = after(board, 'add', 'Beta work', '--milestone', ' v3 /  beta ');
  board = after(board, 'add', 'Parent work', '--milestone', 'v3');
  board = after(board, 'add', 'Patch', '--milestone', '2.85');
  return after(board, 'add', 'Someday');
}

describe('board --milestone', () => {
  it('add writes the name, its spaces run together around the slash', () => {
    expect(allCards(planned()).map((card) => card.milestone)).toEqual(['v3/alpha', 'v3/beta', 'v3', '2.85', undefined]);
  });

  it('list --milestone of a parent lists its children too, and nothing else', () => {
    const listed = output(planned(), 'list', '--milestone', 'v3');
    expect(listed).toContain('Alpha work');
    expect(listed).toContain('Beta work');
    expect(listed).toContain('Parent work');
    expect(listed).not.toContain('Patch');
    expect(listed).not.toContain('Someday');
  });

  it('list --milestone of a child lists only that child', () => {
    const listed = output(planned(), 'list', '--milestone', 'v3/beta');
    expect(listed).toContain('Beta work');
    expect(listed).not.toContain('Alpha work');
    expect(listed).not.toContain('Parent work');
  });

  it('list prints each card\'s milestone beside its title', () => {
    expect(output(planned(), 'list')).toContain('Patch  (2.85)');
  });

  it('set changes it and an empty one clears it', () => {
    const board = planned();
    const id = allCards(board)[3].id;
    expect(allCards(after(board, 'set', id, '--milestone', 'v3/beta'))[3].milestone).toBe('v3/beta');
    expect(allCards(after(board, 'set', id, '--milestone', ''))[3].milestone).toBeUndefined();
  });

  it('refuses a second level of nesting and an empty side', () => {
    const board = planned();
    expect(output(board, 'set', allCards(board)[0].id, '--milestone', 'v3/beta/one')).toMatch(/^refused: not a milestone/);
    expect(output(board, 'add', 'X', '--milestone', 'v3/')).toMatch(/^refused: not a milestone/);
    expect(output(board, 'list', '--milestone', '')).toBe('refused: --milestone needs a name');
  });
});

describe('a card file\'s milestone', () => {
  it('is one line in the header, after the priority', () => {
    const card = { ...allCards(planned())[1], column: 'Backlog', order: 0 };
    const text = cardToMarkdown(card);
    expect(text).toContain('priority: medium\nmilestone: v3/beta\n');
    expect(cardFromMarkdown(text).milestone).toBe('v3/beta');
  });
});
