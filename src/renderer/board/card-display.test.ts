import { describe, expect, it } from 'vitest';
import { type Board, type Card, newColumn } from '../../shared/board/board';
import { DISPLAY_FIELDS, displayFromStored, drawnFields, toggledDisplay, type DisplayField } from './card-display';

const now = Date.parse('2026-12-26T10:00:00Z');
const card: Card = {
  id: 'a', title: 'a', notes: '', priority: 'high', parent: null, milestone: 'v3', branch: 'fix', pullRequest: 7,
  assignee: 'Sam', agent: 'terminal 2', createdAt: '2026-12-23T10:00:00Z',
  comments: [{ at: '2026-12-24T10:00:00Z', body: 'one' }],
};
const bare: Card = { id: 'b', title: 'b', notes: '', priority: 'low', parent: 'a' };
const board: Board = { columns: [newColumn('Todo', [card]), newColumn('Done', [bare])] };

// What is drawn, by name: a field left out, an undefined one and an empty list look the same on the card.
const drawn = (of: Card, shown: readonly DisplayField[]) =>
  Object.fromEntries(Object.entries(drawnFields(board, of, of.pullRequest === undefined ? undefined : 'running', shown, now)).filter(([, value]) => value !== undefined && !(Array.isArray(value) && value.length === 0)));

describe('drawnFields', () => {
  it('draws every field when every one is chosen', () => {
    expect(drawn(card, DISPLAY_FIELDS)).toEqual({
      priority: 'high', milestone: 'v3', comments: '1 comment', flight: { field: 'pullRequest', text: 'fix · #7 · ◌' },
      assignee: 'Sam on terminal 2', age: '3 days ago', subtasks: [1],
    });
  });

  it('draws nothing but the title when none is', () => {
    expect(drawn(card, [])).toEqual({});
  });

  it.each([
    ['branch', { flight: { field: 'branch', text: 'fix' } }],
    ['pullRequest', { flight: { field: 'pullRequest', text: '#7 · ◌' } }],
  ] as const)('draws %s alone on the line they share, the checks with the pull request', (field, expected) => {
    expect(drawn(card, [field])).toEqual(expected);
  });

  it('leaves out a chosen field the card has nothing for', () => {
    expect(drawn(bare, DISPLAY_FIELDS)).toEqual({ priority: 'low' });
  });

  it('counts more than one comment, and says nothing for a date it cannot read', () => {
    const two = { ...card, createdAt: 'last tuesday', comments: [...card.comments ?? [], { at: '', body: 'two' }] };
    expect(drawn(two, ['comments', 'age'])).toEqual({ comments: '2 comments' });
  });
});

describe('displayFromStored', () => {
  it('draws what a card always drew until something is chosen, or when it cannot be read', () => {
    const before = ['priority', 'branch', 'pullRequest', 'assignee', 'comments', 'subtasks'];
    for (const text of [null, 'not json', '{"age":true}']) expect(displayFromStored(text)).toEqual(before);
  });

  it('keeps an empty choice, and drops a field it does not know', () => {
    expect(displayFromStored('[]')).toEqual([]);
    expect(displayFromStored('["age","colour","priority"]')).toEqual(['priority', 'age']);
  });
});

describe('toggledDisplay', () => {
  it('takes a shown field away and puts a hidden one back in its place', () => {
    expect(toggledDisplay(['priority', 'age'], 'age')).toEqual(['priority']);
    expect(toggledDisplay(['priority', 'age'], 'milestone')).toEqual(['priority', 'milestone', 'age']);
  });
});
