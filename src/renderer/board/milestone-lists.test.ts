import { describe, expect, it } from 'vitest';
import { setMilestone, type Board } from '../../shared/board/board';
import { boardWith } from '../../shared/board/test-board';
import { ALL_CARDS, UNPLANNED } from '../../shared/board/milestones';
import { nameList, switcherList } from './milestone-lists';

function planned(): Board {
  const board = boardWith('Todo', 'a', 'b', 'c');
  const once = setMilestone(board, ['a'], 'v3/beta', { column: 1, card: 0 }).board;
  return setMilestone(once, ['b'], '2.85', { column: 1, card: 0 }).board;
}

describe('the switcher list', () => {
  it('marks the shown view, then offers to close it, then the closed ones to reopen', () => {
    const { rows, current } = switcherList(planned(), { kind: 'named', name: 'v3' }, ['2.85']);
    expect(rows.map((row) => `${row.name} | ${row.detail}`)).toEqual([
      '● v3 | 1 open', 'v3/beta | 1 open', 'unplanned | 1 open', 'all | 3 open',
      'Close v3 | its cards stay under all, / and f', '2.85 | closed · Enter reopens',
    ]);
    expect(rows[1].className).toBe('milestone-child');
    expect(current).toBe(rows[0].choice);
  });

  it('offers no Close under unplanned or all', () => {
    expect(switcherList(planned(), UNPLANNED, []).rows.some((row) => row.name.startsWith('Close'))).toBe(false);
  });

  it('a close shows every card, a reopen of a child reopens its parent and shows the child', () => {
    const closing = switcherList(planned(), { kind: 'named', name: 'v3' }, ['2.85']).rows;
    expect(closing.find((row) => row.name === 'Close v3')?.choice).toEqual({ view: ALL_CARDS, closed: ['2.85', 'v3'] });
    const reopening = switcherList(planned(), ALL_CARDS, ['v3', 'v3/beta', '2.85']).rows;
    expect(reopening.find((row) => row.name === 'v3/beta')?.choice).toEqual({ view: { kind: 'named', name: 'v3/beta' }, closed: ['2.85'] });
  });
});

describe('the name list', () => {
  const names = ['2.85', 'v3', 'v3/beta'];

  it('offers the names on the board, and No milestone for a card that has one', () => {
    expect(nameList(names, '2.85', '', true).map((row) => [row.name, row.choice])).toEqual([
      ['● 2.85', '2.85'], ['v3', 'v3'], ['v3/beta', 'v3/beta'], ['No milestone', ''],
    ]);
  });

  it('offers what is typed as a new name, its spaces tidied, and not one already there', () => {
    expect(nameList(names, undefined, 'v3 / gamma', false).map((row) => row.choice)).toEqual(['v3/gamma']);
    expect(nameList(names, undefined, 'v3/beta', false).filter((row) => row.detail === 'new milestone')).toEqual([]);
    expect(nameList(names, undefined, 'a/b/c', false)).toEqual([]);
  });

  it('offers No milestone for marked cards when any of them has one', () => {
    expect(nameList(names, undefined, '', true).map((row) => row.choice)).toContain('');
    expect(nameList(names, undefined, '', false).map((row) => row.choice)).not.toContain('');
  });
});
