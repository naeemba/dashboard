import { describe, expect, it } from 'vitest';
import { type Board, type Card, newColumn } from '../../shared/board/board';
import { DISPLAY_FIELDS, displayFromStored, drawnFields, initials, toggledDisplay, type DisplayField } from './card-display';

const now = Date.parse('2026-12-26T10:00:00Z');
const card: Card = {
  id: 'a', title: 'a', notes: '', priority: 'high', parent: null, milestone: 'v3', branch: 'fix', pullRequest: 7,
  assignee: 'Sam', agent: 'terminal 2', createdAt: '2026-12-23T10:00:00Z',
  comments: [{ at: '2026-12-24T10:00:00Z', body: 'one' }],
};
const bare: Card = { id: 'b', title: 'b', notes: '', priority: 'low', parent: 'a' };
const board: Board = { columns: [newColumn('Todo', [card]), newColumn('Done', [bare])] };

// What is drawn, by name: a field left out and an undefined one look the same on the card.
const drawn = (of: Card, shown: readonly DisplayField[]) =>
  Object.fromEntries(Object.entries(drawnFields(board, of, of.pullRequest === undefined ? undefined : 'running', shown, now)).filter(([, value]) => value !== undefined));

describe('drawnFields', () => {
  it('draws every field when every one is chosen', () => {
    expect(drawn(card, DISPLAY_FIELDS)).toEqual({
      priority: 'high', milestone: 'v3', comments: 1, branch: 'fix', pullRequest: '#7 · ◌',
      assignee: { initials: 'SA', agent: 'terminal 2', label: 'Sam on terminal 2' }, age: '3 days ago', subtasks: '1/1',
    });
  });

  it('draws nothing but the title when none is', () => {
    expect(drawn(card, [])).toEqual({});
  });

  it.each([
    ['branch', { branch: 'fix' }],
    ['pullRequest', { pullRequest: '#7 · ◌' }],
  ] as const)('draws %s without the other, the checks with the pull request', (field, expected) => {
    expect(drawn(card, [field])).toEqual(expected);
  });

  it('leaves out a chosen field the card has nothing for', () => {
    expect(drawn(bare, DISPLAY_FIELDS)).toEqual({ priority: 'low' });
  });

  it('counts the finished subtasks of all of them', () => {
    const open: Card = { ...bare, id: 'c' };
    const dropped: Card = { ...bare, id: 'd' };
    const split: Board = { columns: [newColumn('Todo', [card, open]), newColumn('Done', [bare]), newColumn('Cancelled', [dropped])] };
    expect(drawnFields(split, card, undefined, ['subtasks']).subtasks).toBe('2/3');
  });

  it('draws an agent without initials when no person is on the card', () => {
    expect(drawn({ ...bare, agent: 'terminal 2' }, ['assignee'])).toEqual({ assignee: { agent: 'terminal 2', label: 'terminal 2' } });
  });

  it('counts more than one comment, and says nothing for a date it cannot read', () => {
    const two = { ...card, createdAt: 'last tuesday', comments: [...card.comments ?? [], { at: '', body: 'two' }] };
    expect(drawn(two, ['comments', 'age'])).toEqual({ comments: 2 });
  });
});

describe('initials', () => {
  it.each([
    ['Sam', 'SA'],
    [' ada  king lovelace ', 'AL'],
  ])('shortens "%s" to %s', (name, expected) => {
    expect(initials(name)).toBe(expected);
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
