import type { Board } from '../../shared/board/board';
import {
  ALL_CARDS, milestoneFrom, milestoneNames, parentOf, sameView, switcherRows, type MilestoneView,
} from '../../shared/board/milestones';
import { markedRows, type SearchRow } from '../../shared/app/fuzzy';

// The rows of the two milestone lists and what Enter on each means; milestone-row.ts draws them.

// What a row of the switcher's list leaves: the view shown and the closed milestones.
export type SwitcherChoice = { view: MilestoneView; closed: string[] };

// Each open milestone, a child under its parent, unplanned and all, the shown one marked; then the
// shown milestone's Close, which leaves the board on all, and the closed ones to reopen. Reopening a
// child reopens its parent, which would otherwise keep it closed. Built once a list is opened, so
// `current` is the very choice the highlight starts on.
export function switcherList(board: Board, shown: MilestoneView, closed: readonly string[]): { rows: SearchRow<SwitcherChoice>[]; current: SwitcherChoice | undefined } {
  let current: SwitcherChoice | undefined;
  const rows: SearchRow<SwitcherChoice>[] = switcherRows(board, closed).map((row) => {
    const choice = { view: row.view, closed: [...closed] };
    const here = sameView(row.view, shown);
    if (here) current = choice;
    return { name: `${here ? '● ' : ''}${row.label}`, detail: `${row.open} open`, choice, ...(row.child ? { className: 'milestone-child' } : {}) };
  });
  const closing: SearchRow<SwitcherChoice>[] = shown.kind === 'named'
    ? [{ name: `Close ${shown.name}`, detail: 'its cards stay under all, / and f', choice: { view: ALL_CARDS, closed: [...closed, shown.name] } }]
    : [];
  const reopening = milestoneNames(board).filter((name) => closed.includes(name)).map((name): SearchRow<SwitcherChoice> => ({
    name,
    detail: 'closed · Enter reopens',
    choice: { view: { kind: 'named', name }, closed: closed.filter((each) => each !== name && each !== parentOf(name)) },
  }));
  return { rows: [...rows, ...closing, ...reopening], current };
}

// What G and the card window's Milestone row offer, each choice the name itself and '' for none: the
// names the query matches, the card's own marked; the query as a new one when it is a name none of
// them is; and No milestone, while nothing is typed, when a card the list is for has one.
export function nameList(names: string[], current: string | undefined, query: string, clearable: boolean): SearchRow<string>[] {
  const typed = milestoneFrom(query);
  const fresh = 'refused' in typed || typed.milestone === undefined || names.includes(typed.milestone)
    ? []
    : [{ name: typed.milestone, detail: 'new milestone', choice: typed.milestone }];
  const none = query.trim() === '' && clearable ? [{ name: 'No milestone', detail: 'unplanned', choice: '' }] : [];
  return [...markedRows(names, current, (name) => name, query), ...fresh, ...none];
}
