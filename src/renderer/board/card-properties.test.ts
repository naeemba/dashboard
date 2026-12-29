import { describe, expect, it } from 'vitest';
import { DEFAULT_PRIORITY, type Board, type Card, newColumn } from '../../shared/board/board';
import { columnGlyph, priorityGlyph } from '../parts/glyphs';
import { propertyGroups, valueFace } from './card-properties';

function card(fields: Partial<Card> = {}): Card {
  return { id: 'x', title: 'Ship it', notes: '', priority: DEFAULT_PRIORITY, parent: null, ...fields };
}

const board = (...cards: Card[]): Board => ({ columns: [newColumn('Doing', cards)] });

const drawn = (shown: Card, ...others: Card[]) => propertyGroups(board(shown, ...others), shown, undefined)
  .map(({ title, properties }) => [title, ...properties.map(({ value, unset }) => value ?? `(${unset})`)]);

describe('propertyGroups', () => {
  it('says what is not set on a bare card, and leaves out what it is not part of', () => {
    expect(drawn(card())).toEqual([['Properties', 'Doing', 'Medium', '(No one)'], ['Milestone', '(No milestone)']]);
  });

  it('hangs the pane under the person, and shows it with nobody named', () => {
    const [properties] = propertyGroups(board(), card({ assignee: 'sam', agent: 'terminal 2' }), undefined);
    expect(properties.properties.slice(-2)).toMatchObject([
      { label: 'Worked by', value: 'sam', action: { kind: 'pick', field: 'assignee' } }, { value: 'terminal 2', under: true },
    ]);
    expect(drawn(card({ agent: 'main' }))[0]).toEqual(['Properties', 'Doing', 'Medium', '(No one)', 'main']);
  });

  it('names a missing pull request beside a branch only', () => {
    expect(drawn(card({ branch: 'codes' }))[2]).toEqual(['Branch', 'codes', '(No pull request)']);
    expect(drawn(card({ branch: 'codes', pullRequest: 4 }))[2]).toEqual(['Branch', 'codes', '#4']);
    expect(drawn(card({ pullRequest: 4 }))[2]).toEqual(['Branch', '#4']);
  });

  it('keeps what each field does', () => {
    const parent = card({ id: 'p', title: 'Checkout' });
    const child = card({ parent: 'p', branch: 'codes', milestone: 'v1.5' });
    const actions = propertyGroups(board(child, parent), child, undefined).flatMap(({ properties }) => properties.map(({ action }) => action));
    expect(actions).toEqual([
      { kind: 'pick', field: 'column' }, { kind: 'pick', field: 'priority' }, { kind: 'pick', field: 'assignee' },
      { kind: 'pick', field: 'milestone' }, { kind: 'copy', text: 'codes' }, undefined, { kind: 'go', id: 'p' },
    ]);
  });
});

describe('valueFace', () => {
  it('marks a value the same in its row and in the list that sets it', () => {
    expect(valueFace(board(), 'column', 'Doing')).toEqual({ name: 'Doing', glyph: columnGlyph(newColumn('Doing', [])) });
    expect(valueFace(board(), 'priority', 'high')).toEqual({ name: 'High', glyph: priorityGlyph('high') });
    expect(valueFace(board(), 'milestone', 'v3/beta')).toEqual({ name: 'v3/beta', glyph: 'milestone' });
    expect(valueFace(board(), 'assignee', 'sam')).toEqual({ name: 'sam', glyph: 'assignee' });
  });
});
