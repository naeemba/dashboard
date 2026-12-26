import { describe, expect, it } from 'vitest';
import { cardById, setNotes } from '../../shared/board/board';
import { board } from '../../shared/board/test-board';
import { windowEditChange, windowEditKey } from './card-window-edit';

const key = (name: string, held: Partial<Record<'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey', boolean>> = {}) =>
  ({ key: name, code: name, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...held });

describe('windowEditKey', () => {
  it('saves a title on Enter, where a description takes a new line', () => {
    expect(windowEditKey('title', key('Enter'))).toBe('save');
    expect(windowEditKey('notes', key('Enter'))).toBeNull();
  });

  it('saves a title on Shift+Enter too, where a description takes a new line', () => {
    expect(windowEditKey('title', key('Enter', { shiftKey: true }))).toBe('save');
    expect(windowEditKey('notes', key('Enter', { shiftKey: true }))).toBeNull();
  });

  it('saves either on Ctrl+Enter or Cmd+Enter, and on neither with another modifier held', () => {
    for (const field of ['title', 'notes'] as const) {
      expect(windowEditKey(field, key('Enter', { ctrlKey: true }))).toBe('save');
      expect(windowEditKey(field, key('Enter', { metaKey: true }))).toBe('save');
      expect(windowEditKey(field, key('Enter', { ctrlKey: true, altKey: true }))).toBeNull();
      expect(windowEditKey(field, key('Enter', { ctrlKey: true, shiftKey: true }))).toBeNull();
    }
  });

  it('cancels either on Escape, and leaves every other key to the box', () => {
    expect(windowEditKey('title', key('Escape'))).toBe('cancel');
    expect(windowEditKey('notes', key('Escape'))).toBe('cancel');
    expect(windowEditKey('title', key('o'))).toBeNull();
    expect(windowEditKey('notes', key('v', { ctrlKey: true }))).toBeNull();
  });
});

describe('windowEditChange', () => {
  const before = board(['Ship it', 'Other']);
  const after = (field: 'title' | 'notes', opened: string, typed: string) => {
    const change = windowEditChange(before, 'Other', field, opened, typed);
    return change && 'board' in change ? cardById(change.board, 'Other') : change;
  };

  it('writes the title or the description on the card named, trimmed', () => {
    expect(after('title', 'Other', ' Renamed ')).toMatchObject({ title: 'Renamed' });
    expect(after('notes', '', 'One\n\nTwo\n')).toMatchObject({ notes: 'One\n\nTwo' });
  });

  it('keeps a title on one line, whatever was pasted into it', () => {
    expect(after('title', 'Other', 'One\r\n  two\n\nthree  four\n')).toMatchObject({ title: 'One two three  four' });
  });

  it('clears a description, and refuses a blank title rather than dropping the card', () => {
    expect(windowEditChange(setNotes(before, { column: 0, card: 1 }, 'Old').board, 'Other', 'notes', 'Old', '')).toHaveProperty('board');
    expect(after('title', 'Other', '  ')).toEqual({ refused: '"Other" keeps its title: a title cannot be blank' });
  });

  it('changes nothing when nothing was typed, even if the description was written meanwhile', () => {
    const written = setNotes(before, { column: 0, card: 1 }, 'What the agent found').board;
    expect(windowEditChange(written, 'Other', 'notes', '', '')).toBeNull();
    expect(windowEditChange(before, 'Other', 'title', 'Other', 'Other ')).toBeNull();
  });

  it('changes nothing for a card that is gone', () => {
    expect(windowEditChange(before, 'Gone', 'title', 'Gone', 'Back')).toBeNull();
  });
});
