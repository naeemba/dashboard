import { describe, expect, it } from 'vitest';
import { setMilestone, type Board } from '../../shared/board/board';
import { boardWith } from '../../shared/board/test-board';
import { ALL_CARDS, UNPLANNED } from '../../shared/board/milestones';
import { nameList, nameOf, switcherList, switcherOutcome } from './milestone-lists';

function planned(): Board {
  const board = boardWith('Todo', 'a', 'b', 'c');
  const once = setMilestone(board, ['a'], 'v3/beta', { column: 1, card: 0 }).board;
  return setMilestone(once, ['b'], '2.85', { column: 1, card: 0 }).board;
}

describe('the switcher list', () => {
  it('marks the shown view, then offers to close it, then the closed ones to reopen', () => {
    const rows = switcherList(planned(), { kind: 'named', name: 'v3' }, ['2.85'], '');
    expect(rows.map((row) => `${row.name} | ${row.detail}`)).toEqual([
      '● v3 | 1 open', 'v3/beta | 1 open', 'unplanned | 1 open', 'all | 3 open',
      'Close v3 | its cards stay under all, / and f', '2.85 | closed · Enter reopens',
    ]);
    expect(rows[1].className).toBe('milestone-child');
  });

  it('offers no Close under unplanned or all', () => {
    expect(switcherList(planned(), UNPLANNED, [], '').some((row) => row.name.startsWith('Close'))).toBe(false);
  });

  it('a close shows every card, a reopen of a child reopens its parent and shows the child', () => {
    expect(switcherOutcome('close:v3', ['2.85'])).toEqual({ view: ALL_CARDS, closed: ['2.85', 'v3'] });
    expect(switcherOutcome('reopen:v3/beta', ['v3', '2.85'])).toEqual({ view: { kind: 'named', name: 'v3/beta' }, closed: ['2.85'] });
    expect(switcherOutcome(`show:${JSON.stringify(UNPLANNED)}`, [])).toEqual({ view: UNPLANNED, closed: [] });
  });
});

describe('the name list', () => {
  it('offers the names on the board, and No milestone for a card that has one', () => {
    expect(nameList(planned(), '2.85', '').map((row) => row.name)).toEqual(['2.85', 'v3', 'v3/beta', 'No milestone'].map((name) => (name === '2.85' ? '● 2.85' : name)));
  });

  it('offers what is typed as a new name, its spaces tidied, and not one already there', () => {
    expect(nameList(planned(), undefined, 'v3 / gamma').map((row) => row.name)).toEqual(['v3/gamma']);
    expect(nameList(planned(), undefined, 'v3/beta').filter((row) => row.detail === 'new milestone')).toEqual([]);
    expect(nameList(planned(), undefined, 'a/b/c')).toEqual([]);
  });

  it('reads the choice back as a name or none', () => {
    const [first] = nameList(planned(), undefined, 'v3 / gamma');
    expect(nameOf(first.choice)).toBe('v3/gamma');
    expect(nameOf(nameList(planned(), '2.85', '').at(-1)!.choice)).toBeUndefined();
  });
});
