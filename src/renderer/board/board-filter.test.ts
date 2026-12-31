import { describe, expect, it } from 'vitest';
import { type Board, type Card, type Selection, newColumn } from '../../shared/board/board';
import type { WorktreeEntry } from '../../shared/app/bridge';
import { ALL_CARDS } from '../../shared/board/milestones';
import {
  actsOnHiddenCard, cardFacts, filterFromStored, filterParts, NO_FACTS, WHOLE_BOARD, whatHidesColumn, cardMatches, changedCardIdAfter, filterAfterPicking, hiddenSelectedCard, drawnRows, keepingRow, keepsSelection, movesHighlightOnly, rowAbove, rowsToDraw, emptyFilter, filterSummary, isFilterActive, realRow, reorderRow, sideRow, settleSelection, stepSelection, visibleRows,
  type BoardFilter,
} from './board-filter';

const now = Date.parse('2026-10-06T12:00:00Z');
const daysAgo = (days: number): string => new Date(now - days * 86_400_000).toISOString();

function card(fields: Partial<Card>): Card {
  return { id: fields.title ?? 'x', title: 'x', notes: '', priority: 'medium', parent: null, ...fields };
}
function boardOf(...columns: Card[][]): Board {
  return { columns: columns.map((cards, index) => (newColumn(`c${index}`, cards))) };
}
function filter(fields: Partial<BoardFilter>): BoardFilter {
  return { ...emptyFilter(), ...fields };
}
function matches(target: Card, fields: Partial<BoardFilter>, board: Board = boardOf([target])): boolean {
  return cardMatches(board, target, filter(fields), now);
}

describe('cardMatches', () => {
  it('matches everything with the empty filter', () => {
    expect(matches(card({}), {})).toBe(true);
    expect(isFilterActive(emptyFilter())).toBe(false);
  });

  it('finds text in the title, notes, comments and branch, ignoring case', () => {
    expect(matches(card({ title: 'Fix Resize' }), { text: 'resize' })).toBe(true);
    expect(matches(card({ notes: 'the resize race' }), { text: 'RESIZE' })).toBe(true);
    expect(matches(card({ comments: [{ body: 'resize again' }] }), { text: 'resize' })).toBe(true);
    expect(matches(card({ branch: 'fix-resize' }), { text: 'resize' })).toBe(true);
    expect(matches(card({ title: 'other' }), { text: 'resize' })).toBe(false);
  });

  it('treats a blank text as no text', () => {
    expect(isFilterActive(filter({ text: '   ' }))).toBe(false);
    expect(matches(card({}), { text: '   ' })).toBe(true);
  });

  it('keeps only the chosen priorities', () => {
    expect(matches(card({ priority: 'urgent' }), { priorities: ['urgent', 'high'] })).toBe(true);
    expect(matches(card({ priority: 'low' }), { priorities: ['urgent', 'high'] })).toBe(false);
  });

  it('tells top-level cards, subtasks and parents apart', () => {
    const parent = card({ id: 'p', title: 'p' });
    const child = card({ id: 'c', title: 'c', parent: 'p' });
    const board = boardOf([parent, child]);
    expect(matches(parent, { family: 'top-level' }, board)).toBe(true);
    expect(matches(child, { family: 'top-level' }, board)).toBe(false);
    expect(matches(child, { family: 'subtasks' }, board)).toBe(true);
    expect(matches(parent, { family: 'parents' }, board)).toBe(true);
    expect(matches(child, { family: 'parents' }, board)).toBe(false);
  });

  it('asks whether a branch, a pull request and comments are there', () => {
    expect(matches(card({ branch: 'b' }), { branch: 'has' })).toBe(true);
    expect(matches(card({}), { branch: 'has' })).toBe(false);
    expect(matches(card({}), { branch: 'none' })).toBe(true);
    expect(matches(card({ pullRequest: 4 }), { pullRequest: 'has' })).toBe(true);
    expect(matches(card({ pullRequest: 4 }), { pullRequest: 'none' })).toBe(false);
    expect(matches(card({ comments: [{ body: 'x' }] }), { comments: 'has' })).toBe(true);
    expect(matches(card({}), { comments: 'none' })).toBe(true);
  });

  it('measures created and updated against now', () => {
    expect(matches(card({ createdAt: daysAgo(0.5) }), { created: 'day' })).toBe(true);
    expect(matches(card({ createdAt: daysAgo(2) }), { created: 'day' })).toBe(false);
    expect(matches(card({ createdAt: daysAgo(6) }), { created: 'week' })).toBe(true);
    expect(matches(card({ createdAt: daysAgo(20) }), { created: 'month' })).toBe(true);
    expect(matches(card({ createdAt: daysAgo(40) }), { created: 'older' })).toBe(true);
    expect(matches(card({ createdAt: daysAgo(20) }), { created: 'older' })).toBe(false);
    expect(matches(card({ updatedAt: daysAgo(1.5) }), { updated: 'week' })).toBe(true);
  });

  it('never places a card with no timestamp on an age', () => {
    expect(matches(card({}), { created: 'older' })).toBe(false);
    expect(matches(card({}), { updated: 'day' })).toBe(false);
    expect(matches(card({}), { created: 'any' })).toBe(true);
  });

  it('needs every field to agree', () => {
    expect(matches(card({ priority: 'urgent', branch: 'b' }), { priorities: ['urgent'], branch: 'none' })).toBe(false);
  });
});

describe('visibleRows', () => {
  it('lists the real index of every matching card, per column', () => {
    const board = boardOf(
      [card({ id: 'a', priority: 'urgent' }), card({ id: 'b' }), card({ id: 'c', priority: 'urgent' })],
      [card({ id: 'd' })],
    );
    expect(visibleRows(board, filter({ priorities: ['urgent'] }), now)).toEqual([[0, 2], []]);
  });
});

describe('filterSummary', () => {
  it('names only the fields that are set', () => {
    expect(filterSummary(filter({ priorities: ['urgent', 'high'], branch: 'has', text: 'resize' })))
      .toBe('"resize" · urgent, high · has branch');
    expect(filterSummary(filter({ family: 'subtasks', created: 'week', comments: 'none' })))
      .toBe('subtasks · no comments · created in the last 7 days');
  });

  it('lists priorities in rank order whatever order they were picked in', () => {
    expect(filterSummary(filter({ priorities: ['low', 'urgent'] }))).toBe('urgent, low');
  });
});

// Column 0 shows real rows 1 and 3; column 1 shows 0, 2 and 4; column 2 shows nothing.
const visible = [[1, 3], [0, 2, 4], []];

describe('settleSelection', () => {
  it('leaves a visible selection alone', () => {
    const selection = { column: 0, card: 3 };
    expect(settleSelection(visible, selection)).toBe(selection);
  });
  it('moves a hidden selection to the first visible card of its column', () => {
    expect(settleSelection(visible, { column: 0, card: 2 })).toEqual({ column: 0, card: 1 });
  });
  it('rests on row 0 in a column with nothing visible', () => {
    expect(settleSelection(visible, { column: 2, card: 5 })).toEqual({ column: 2, card: 0 });
  });
  it('hands back the same selection when it is already resting there', () => {
    const selection = { column: 2, card: 0 };
    expect(settleSelection(visible, selection)).toBe(selection);
  });
});

describe('stepSelection', () => {
  it('walks up and down over visible rows only, stopping at the ends', () => {
    expect(stepSelection(visible, { column: 0, card: 1 }, 'down')).toEqual({ column: 0, card: 3 });
    expect(stepSelection(visible, { column: 0, card: 3 }, 'down')).toEqual({ column: 0, card: 3 });
    expect(stepSelection(visible, { column: 0, card: 1 }, 'up')).toEqual({ column: 0, card: 1 });
  });
  it('keeps its place among visible rows across columns', () => {
    expect(stepSelection(visible, { column: 0, card: 3 }, 'right')).toEqual({ column: 1, card: 2 });
    expect(stepSelection(visible, { column: 1, card: 4 }, 'left')).toEqual({ column: 0, card: 3 });
  });
  it('lands on row 0 of a column with nothing visible, and walks on out of it', () => {
    expect(stepSelection(visible, { column: 1, card: 2 }, 'right')).toEqual({ column: 2, card: 0 });
    expect(stepSelection(visible, { column: 2, card: 0 }, 'left')).toEqual({ column: 1, card: 0 });
  });
  it('stays put going up or down in a column with nothing visible', () => {
    expect(stepSelection(visible, { column: 2, card: 0 }, 'down')).toEqual({ column: 2, card: 0 });
  });
  it('stops at the outer columns', () => {
    expect(stepSelection(visible, { column: 0, card: 1 }, 'left')).toEqual({ column: 0, card: 1 });
  });
});

describe('reorderRow', () => {
  it('swaps past hidden cards with the visible neighbour', () => {
    expect(reorderRow(visible, { column: 0, card: 3 }, 'up')).toBe(1);
    expect(reorderRow(visible, { column: 0, card: 1 }, 'down')).toBe(4);
  });
  it('has nothing to swap with at the ends', () => {
    expect(reorderRow(visible, { column: 0, card: 1 }, 'up')).toBeNull();
    expect(reorderRow(visible, { column: 0, card: 3 }, 'down')).toBeNull();
  });
  it('moves nothing when the selected card is itself hidden', () => {
    expect(reorderRow(visible, { column: 0, card: 2 }, 'down')).toBeNull();
  });
});

describe('sideRow', () => {
  // Todo has eight hidden cards above the one shown; Doing shows its first two of three.
  const shown = [[8], [0, 1]];
  it('lands the card at its place on screen, not at its real row', () => {
    expect(sideRow(shown, { column: 0, card: 8 }, 1, 3)).toBe(0);
  });
  it('goes just after the last card shown when the target shows fewer', () => {
    expect(sideRow([[0, 1, 2], [4]], { column: 0, card: 2 }, 1, 9)).toBe(5);
  });
});

describe('realRow', () => {
  it('drops before the visible card at that row', () => {
    expect(realRow(visible, 1, 1, 6)).toBe(2);
  });
  it('drops right after the last visible card when aimed past it', () => {
    expect(realRow(visible, 1, 3, 6)).toBe(5);
  });
  it('drops at the end of a column with nothing visible', () => {
    expect(realRow(visible, 2, 0, 7)).toBe(7);
  });
});

describe('actsOnHiddenCard', () => {
  const board = boardOf([card({ id: 'a' }), card({ id: 'b' })], []);
  const shown = [[1], []];

  it('refuses a card key while the selection sits on a card the filter hides', () => {
    expect(actsOnHiddenCard(board, shown, { column: 0, card: 0 }, 'board-delete')).toBe(true);
    expect(actsOnHiddenCard(board, shown, { column: 0, card: 0 }, 'board-edit')).toBe(true);
    expect(actsOnHiddenCard(board, shown, { column: 0, card: 0 }, 'board-move')).toBe(true);
  });

  it('lets a card key through on a card you can see', () => {
    expect(actsOnHiddenCard(board, shown, { column: 0, card: 1 }, 'board-delete')).toBe(false);
  });

  it('lets through the keys that are not about the selected card', () => {
    for (const kind of ['board-select', 'board-add', 'board-sort', 'board-search', 'board-undo', 'board-filter', 'board-display'] as const) {
      expect(actsOnHiddenCard(board, shown, { column: 0, card: 0 }, kind)).toBe(false);
    }
  });

  it('has nothing to refuse in an empty column', () => {
    expect(actsOnHiddenCard(board, shown, { column: 1, card: 0 }, 'board-delete')).toBe(false);
  });
});

describe('whatHidesColumn', () => {
  const board = boardOf([card({ title: 'checkout bug', milestone: '2.85' }), card({ title: 'login page', milestone: 'v3' })]);

  const on = filter({ text: 'nothing' });

  it('blames the filter when one is on and a card in the column is in the milestone shown', () => {
    expect(whatHidesColumn(board, on, { kind: 'named', name: 'v3' }, 0)).toBe('filter');
    expect(whatHidesColumn(board, on, ALL_CARDS, 0)).toBe('filter');
  });

  it('blames the milestone when no card in the column is in it', () => {
    expect(whatHidesColumn(board, on, { kind: 'named', name: 'v4' }, 0)).toBe('milestone');
    expect(whatHidesColumn(board, emptyFilter(), { kind: 'unplanned' }, 0)).toBe('milestone');
  });

  it('blames their age when nothing else narrows the column', () => {
    expect(whatHidesColumn(board, emptyFilter(), ALL_CARDS, 0)).toBe('age');
  });
});

describe('keepingRow', () => {
  it('puts the selected card back among the rows, in board order', () => {
    expect(keepingRow(visible, { column: 0, card: 2 })).toEqual([[1, 2, 3], [0, 2, 4], []]);
  });
  it('hands back the same rows when the card is already shown', () => {
    expect(keepingRow(visible, { column: 0, card: 1 })).toBe(visible);
  });
});

describe('rowsToDraw', () => {
  it('keeps a hidden selected card on screen while a box is open on it', () => {
    const selection = { column: 0, card: 2 };
    const drawn = rowsToDraw(visible, selection, true);
    expect(drawn.selection).toBe(selection);
    expect(drawn.visible[0]).toEqual([1, 2, 3]);
  });

  it('settles a hidden selection when nothing is being typed', () => {
    expect(rowsToDraw(visible, { column: 0, card: 2 }, false))
      .toEqual({ visible, selection: { column: 0, card: 1 } });
  });

  it('keeps the new card a filter would hide, on a column the filter empties', () => {
    const selection = { column: 2, card: 3 };
    expect(rowsToDraw(visible, selection, true).visible[2]).toEqual([3]);
  });
});

describe('movesHighlightOnly', () => {
  const rows = (drawn: number[][], selection: Selection) => ({ visible: drawn, selection });

  it('moves only the highlight when the drawn rows stay the same', () => {
    const selection = { column: 1, card: 2 };
    expect(movesHighlightOnly(visible, rows(visible.map((column) => [...column]), selection), selection)).toBe(true);
  });

  it('redraws when the rows drawn change, as when stepping off a kept card', () => {
    const selection = { column: 0, card: 3 };
    expect(movesHighlightOnly([[1, 2, 3], [0, 2, 4], []], rows(visible, selection), selection)).toBe(false);
  });

  it('redraws when the arrow lands on a card that is not drawn, as in an empty column', () => {
    const selection = { column: 2, card: 0 };
    expect(movesHighlightOnly(visible, rows(visible, selection), selection)).toBe(false);
  });
});

describe('drawnRows', () => {
  const board = boardOf([card({ id: 'a', title: 'apple' }), card({ id: 'b', title: 'berry' })]);
  const narrowed = filter({ text: 'apple' });

  it('keeps the card just changed on screen while the selection is on it', () => {
    expect(drawnRows(board, narrowed, now, { column: 0, card: 1 }, false, 'b').visible).toEqual([[0, 1]]);
  });

  it('drops it once the selection is elsewhere', () => {
    expect(drawnRows(board, narrowed, now, { column: 0, card: 0 }, false, 'b').visible).toEqual([[0]]);
  });
});

describe('keepsSelection', () => {
  const board = boardOf([card({ id: 'a' }), card({ id: 'c' })]);

  it('keeps the card a change just landed on while the selection is on it', () => {
    expect(keepsSelection(board, { column: 0, card: 1 }, false, 'c')).toBe(true);
  });
  it('lets it go once the selection moves off it', () => {
    expect(keepsSelection(board, { column: 0, card: 0 }, false, 'c')).toBe(false);
    expect(keepsSelection(board, { column: 0, card: 1 }, false, null)).toBe(false);
  });
  it('keeps the card being typed into', () => {
    expect(keepsSelection(board, { column: 0, card: 0 }, true, null)).toBe(true);
  });

  it('leaves the selection on a card a change took out of the filter', () => {
    // Todo shows A and C under `urgent`; `p` on C takes it to high.
    const changed = boardOf([card({ id: 'a', priority: 'urgent' }), card({ id: 'b' }), card({ id: 'c', priority: 'high' })]);
    const selection = { column: 0, card: 2 };
    const rows = visibleRows(changed, filter({ priorities: ['urgent'] }), now);
    const drawn = rowsToDraw(rows, selection, keepsSelection(changed, selection, false, 'c'));
    expect(drawn.selection).toBe(selection);
    expect(drawn.visible[0]).toEqual([0, 2]);
  });
});

describe('hiddenSelectedCard', () => {
  const board = boardOf([card({ id: 'a', priority: 'urgent' }), card({ id: 'b' })]);
  const urgent = filter({ priorities: ['urgent'] });
  it('is the selected card when the filter does not match it', () => {
    expect(hiddenSelectedCard(board, { column: 0, card: 1 }, urgent, now, false)?.id).toBe('b');
  });
  it('is undefined when the filter matches it', () => {
    expect(hiddenSelectedCard(board, { column: 0, card: 0 }, urgent, now, false)).toBeUndefined();
  });
  it('is undefined while the card is being typed into', () => {
    expect(hiddenSelectedCard(board, { column: 0, card: 1 }, urgent, now, true)).toBeUndefined();
  });
});

describe('changedCardIdAfter', () => {
  const a = card({ id: 'a', priority: 'urgent' });
  const b = card({ id: 'b' });
  const c = card({ id: 'c', priority: 'urgent' });
  const before = boardOf([a, c, b]);

  it('is null for the neighbour a delete leaves selected, so the filter can settle off it', () => {
    const after = boardOf([a, b]);
    expect(changedCardIdAfter(before, { column: 0, card: 1 }, after, { column: 0, card: 1 })).toBeNull();
    const urgent = filter({ priorities: ['urgent'] });
    const selection = { column: 0, card: 1 };
    const drawn = rowsToDraw(visibleRows(after, urgent, now), selection, keepsSelection(after, selection, false, null));
    expect(drawn.selection).toEqual({ column: 0, card: 0 });
  });
  it('is the card a change altered', () => {
    const after = boardOf([a, { ...c, priority: 'high' }, b]);
    expect(changedCardIdAfter(before, { column: 0, card: 0 }, after, { column: 0, card: 1 })).toBe('c');
  });
  it('is the card that was already selected, even untouched', () => {
    expect(changedCardIdAfter(before, { column: 0, card: 2 }, before, { column: 0, card: 2 })).toBe('b');
  });
  it('is a card the change brought back', () => {
    const without = boardOf([a, b]);
    expect(changedCardIdAfter(without, { column: 0, card: 1 }, before, { column: 0, card: 1 })).toBe('c');
  });
});

describe('filterAfterPicking', () => {
  const board = boardOf([card({ id: 'a', priority: 'urgent' }), card({ id: 'b' })]);
  const urgent = filter({ priorities: ['urgent'] });
  it('drops a filter that hides the card picked by name', () => {
    expect(filterAfterPicking(board, board.columns[0].cards[1], urgent, now)).toEqual(emptyFilter());
  });
  it('keeps a filter the card matches', () => {
    expect(filterAfterPicking(board, board.columns[0].cards[0], urgent, now)).toBe(urgent);
  });
});

describe('rowAbove', () => {
  it('is the visible card above, skipping hidden ones', () => {
    expect(rowAbove(visible, { column: 1, card: 4 })).toBe(2);
  });
  it('is -1 on the top visible card', () => {
    expect(rowAbove(visible, { column: 1, card: 0 })).toBe(-1);
  });
  it('is -1 when the selected card is itself hidden', () => {
    expect(rowAbove(visible, { column: 0, card: 2 })).toBe(-1);
  });
});

describe('quick filters', () => {
  const facts = { needsMe: new Set(['waits']), running: new Set(['works', 'waits']) };
  const quick = (target: Card, on: BoardFilter['quick'], at: number = now): boolean =>
    cardMatches(boardOf([target]), target, filter({ quick: on }), at, facts);

  it('keeps the cards each one names, and only those', () => {
    expect(quick(card({ id: 'waits' }), ['needs-me'])).toBe(true);
    expect(quick(card({ id: 'works' }), ['needs-me'])).toBe(false);
    expect(quick(card({ id: 'works' }), ['running'])).toBe(true);
  });

  it('combines with each other and with the fields', () => {
    expect(quick(card({ id: 'waits' }), ['needs-me', 'running'])).toBe(true);
    expect(quick(card({ id: 'works' }), ['needs-me', 'running'])).toBe(false);
    const urgent = card({ id: 'waits', priority: 'urgent' });
    expect(cardMatches(boardOf([urgent]), urgent, filter({ quick: ['needs-me'], priorities: ['low'] }), now, facts)).toBe(false);
  });

  it('reads changed today as since local midnight, not the last 24 hours', () => {
    const evening = new Date(2026, 9, 6, 20).getTime();
    expect(quick(card({ updatedAt: new Date(2026, 9, 6, 0, 30).toISOString() }), ['changed-today'], evening)).toBe(true);
    expect(quick(card({ updatedAt: new Date(2026, 9, 5, 23, 30).toISOString() }), ['changed-today'], evening)).toBe(false);
    expect(quick(card({}), ['changed-today'], evening)).toBe(false);
  });

  it('counts as a filter that is on, and names itself first', () => {
    expect(isFilterActive(filter({ quick: ['running'] }))).toBe(true);
    expect(filterParts(filter({ quick: ['changed-today', 'needs-me'], priorities: ['high'] }))).toEqual(['needs me', 'changed today', 'high']);
  });
});

describe('cardFacts', () => {
  const board: Board = { columns: [
    newColumn('Doing', [card({ id: 'asking' }), card({ id: 'idle' }), card({ id: 'failing' }), card({ id: 'ended' })]),
    newColumn('Review', [card({ id: 'waiting' })], { type: 'in progress', pullRequestOpened: true }),
  ] };
  const entry = (cardId: string, pane: number | null) => ({ cardId, pane } as WorktreeEntry);
  const facts = cardFacts(
    board,
    { asking: new Set(['asking']), failing: new Set(['failing']), ended: new Set(['ended']) },
    [entry('asking', 1), entry('idle', null), entry('waiting', 2)],
  );

  it('needs you for a card in the column for open pull requests, a worker asking, a failed check, and a run that ended', () => {
    expect([...facts.needsMe].sort()).toEqual(['asking', 'ended', 'failing', 'waiting']);
  });

  it('runs where a pane holds an agent on the card', () => {
    expect([...facts.running].sort()).toEqual(['asking', 'waiting']);
  });
});

describe('Done and Cancelled show the last 14 days', () => {
  const board: Board = { columns: [
    newColumn('Todo', [card({ id: 'old todo', updatedAt: daysAgo(40) })]),
    newColumn('Done', [card({ id: 'old', updatedAt: daysAgo(20) }), card({ id: 'recent', updatedAt: daysAgo(3) }), card({ id: 'undated' })]),
    newColumn('Cancelled', [card({ id: 'gone', createdAt: daysAgo(15) })]),
  ] };

  it('hides a finished card older than 14 days, and never a card in an open column or one with no date', () => {
    expect(visibleRows(board, emptyFilter(), now)).toEqual([[0], [1, 2], []]);
  });

  it('reaches every finished card while a filter is on', () => {
    expect(visibleRows(board, filter({ priorities: ['medium'] }), now)).toEqual([[0], [0, 1, 2], [0]]);
  });

  it('draws the newest finished first whatever the sort', () => {
    const drawn = drawnRows(board, filter({ priorities: ['medium'] }), now, { column: 0, card: 0 }, false, null, WHOLE_BOARD);
    expect(drawn.visible[1]).toEqual([1, 0, 2]);
  });

  it('keeps a card picked by the search drawn while the selection is on it', () => {
    const drawn = drawnRows(board, emptyFilter(), now, { column: 1, card: 0 }, false, 'old', WHOLE_BOARD);
    expect(drawn.visible[1]).toEqual([1, 0, 2]);
    expect(drawn.selection).toEqual({ column: 1, card: 0 });
  });
});

describe('drawnRows under a sort', () => {
  const board = boardOf([card({ id: 'a', priority: 'low' }), card({ id: 'b', priority: 'urgent' }), card({ id: 'c', priority: 'low' })]);
  const byPriority = { ...WHOLE_BOARD, facts: NO_FACTS, sort: 'priority' as const };

  it('settles a hidden selection on the top card drawn', () => {
    const drawn = drawnRows(board, emptyFilter(), now, { column: 0, card: 5 }, false, null, byPriority);
    expect(drawn.visible).toEqual([[1, 0, 2]]);
    expect(drawn.selection).toEqual({ column: 0, card: 1 });
  });

  it('walks the arrows in the order drawn', () => {
    const drawn = drawnRows(board, emptyFilter(), now, { column: 0, card: 1 }, false, null, byPriority);
    expect(stepSelection(drawn.visible, { column: 0, card: 1 }, 'down')).toEqual({ column: 0, card: 0 });
  });
});

describe('filterFromStored', () => {
  it('reads back what was stored', () => {
    const stored = filter({ quick: ['needs-me'], text: 'x', priorities: ['high'], branch: 'none', updated: 'week' });
    expect(filterFromStored(JSON.stringify(stored))).toEqual(stored);
  });

  it('reads what it cannot as every card', () => {
    expect(filterFromStored(null)).toEqual(emptyFilter());
    expect(filterFromStored('{oops')).toEqual(emptyFilter());
    expect(filterFromStored('"text"')).toEqual(emptyFilter());
    expect(filterFromStored(JSON.stringify({ quick: ['bogus', 'running'], branch: 'maybe', text: 4 })))
      .toEqual(filter({ quick: ['running'] }));
  });
});
