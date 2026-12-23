import { describe, expect, it } from 'vitest';
import { cardAt, cardById, setAssignee, setMilestone, type Board } from '../../shared/board/board';
import { boardWith } from '../../shared/board/test-board';
import type { PickedField } from './card-fields';
import { cardPickChange, cardPickRows, typedPick } from './card-picks';

const at = { column: 1, card: 0 };
const plain = boardWith('Todo', 'one', 'two', 'three');

function rows(board: Board, field: PickedField): string[] {
  const card = cardAt(board, at);
  if (!card) throw new Error('no card');
  return cardPickRows(board, card, field).map((row) => `${row.current ? '● ' : ''}${row.name}`);
}

describe('cardPickRows', () => {
  it('offers every column and every priority, the card\'s own marked', () => {
    expect(rows(plain, 'column')).toEqual(['Backlog', '● Todo', 'Ship', 'Doing', 'Review', 'Done', 'Cancelled']);
    expect(rows(plain, 'priority')).toEqual(['urgent', 'high', '● medium', 'low']);
  });

  it('offers the milestones on the board, none for a card that has one, and a new one', () => {
    const planned = setMilestone(plain, ['two'], 'v3/beta', at).board;
    expect(rows(planned, 'milestone')).toEqual(['v3', 'v3/beta', 'New milestone…']);
    expect(rows(setMilestone(planned, ['one'], 'v3', at).board, 'milestone')).toEqual(['● v3', 'v3/beta', 'No milestone', 'New milestone…']);
  });

  it('offers each person on the board once, however their name was typed', () => {
    const named = setAssignee(setAssignee(plain, { column: 1, card: 1 }, 'Naeemba').board, { column: 1, card: 2 }, 'benyamin').board;
    expect(rows(named, 'assignee')).toEqual(['benyamin', 'Naeemba', 'Someone else…']);
    expect(rows(setAssignee(named, at, 'naeemba ').board, 'assignee')).toEqual(['benyamin', '● naeemba ', 'No one', 'Someone else…']);
  });

  it('clears the field from the none row, and asks for a name from the last', () => {
    const card = cardAt(setMilestone(plain, ['one'], 'v3', at).board, at)!;
    expect(cardPickRows(plain, card, 'milestone').slice(-2).map((row) => row.pick)).toEqual([{ kind: 'value', value: undefined }, { kind: 'typed', field: 'milestone' }]);
  });
});

describe('typedPick', () => {
  it('reads a name, refuses what is no milestone, and changes nothing for an empty box', () => {
    expect(typedPick('milestone', ' v3 / beta ')).toEqual({ value: 'v3/beta' });
    expect(typedPick('milestone', 'a/b/c')).toHaveProperty('refused');
    expect(typedPick('milestone', ' ')).toBeNull();
    expect(typedPick('assignee', ' a/b/c ')).toEqual({ value: 'a/b/c' });
    expect(typedPick('assignee', '')).toBeNull();
  });
});

describe('cardPickChange', () => {
  it('sets each field on the card', () => {
    const picked = (field: PickedField, value: string | undefined) => cardById(cardPickChange(plain, at, field, value).board, 'one');
    expect(picked('priority', 'urgent')).toMatchObject({ priority: 'urgent' });
    expect(picked('milestone', 'v3')).toMatchObject({ milestone: 'v3' });
    expect(picked('assignee', 'naeemba')).toMatchObject({ assignee: 'naeemba' });
    expect(cardPickChange(plain, at, 'column', 'Doing').selection).toEqual({ column: 3, card: 0 });
  });

  it('hands back the same board for the value the card has, a column that is gone or no card', () => {
    const same = (field: PickedField, value: string | undefined, selection = at) => cardPickChange(plain, selection, field, value).board === plain;
    expect(same('priority', 'medium')).toBe(true);
    expect(same('milestone', undefined)).toBe(true);
    expect(same('assignee', undefined)).toBe(true);
    expect(same('column', 'Todo')).toBe(true);
    expect(same('column', 'Nowhere')).toBe(true);
    expect(same('priority', 'urgent', { column: 0, card: 0 })).toBe(true);
  });
});
