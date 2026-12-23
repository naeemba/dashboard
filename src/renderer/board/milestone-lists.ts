import type { Board } from '../../shared/board/board';
import {
  ALL_CARDS, milestoneFrom, milestoneNames, parentOf, sameView, switcherRows, type MilestoneView,
} from '../../shared/board/milestones';
import { ranked, type SearchRow } from '../../shared/app/fuzzy';

// The rows of the two milestone lists and what Enter on each means; milestone-row.ts draws them.

// The switcher's list: a view to show, the shown milestone to close, or a closed one to reopen.
export type SwitcherChoice = `show:${string}` | `close:${string}` | `reopen:${string}`;

// Each open milestone, a child under its parent, unplanned and all, the shown one marked; then the
// shown milestone's Close, and the closed ones to reopen. Typing narrows them all.
export function switcherList(board: Board, shown: MilestoneView, closed: readonly string[], query: string): SearchRow<SwitcherChoice>[] {
  const rows: SearchRow<SwitcherChoice>[] = switcherRows(board, closed).map((row) => ({
    name: `${sameView(row.view, shown) ? '● ' : ''}${row.label}`,
    detail: `${row.open} open`,
    choice: `show:${JSON.stringify(row.view)}`,
    ...(row.child ? { className: 'milestone-child' } : {}),
  }));
  const closing: SearchRow<SwitcherChoice>[] = shown.kind === 'named'
    ? [{ name: `Close ${shown.name}`, detail: 'its cards stay under all, / and f', choice: `close:${shown.name}` }]
    : [];
  const reopening = milestoneNames(board).filter((name) => closed.includes(name)).map((name): SearchRow<SwitcherChoice> => ({
    name, detail: 'closed · Enter reopens', choice: `reopen:${name}`,
  }));
  return ranked([...rows, ...closing, ...reopening], (row) => row.name, query);
}

// The view shown and the closed milestones once a row is chosen. A closed milestone leaves the board
// on all; reopening a child reopens its parent, which would otherwise keep it closed.
export function switcherOutcome(choice: SwitcherChoice, closed: readonly string[]): { view: MilestoneView; closed: string[] } {
  const [kind] = choice.split(':', 1);
  const rest = choice.slice(kind.length + 1);
  if (kind === 'show') return { view: JSON.parse(rest) as MilestoneView, closed: [...closed] };
  if (kind === 'close') return { view: ALL_CARDS, closed: [...closed, rest] };
  return { view: { kind: 'named', name: rest }, closed: closed.filter((name) => name !== rest && name !== parentOf(rest)) };
}

export const nameChoice = (name: string) => `name:${name}`;
const NONE = 'none';

// The names on the board the query matches, the card's own marked; the query as a new one when it is a
// name none of them is; and No milestone, for a card that has one, while nothing is typed.
export function nameList(board: Board, current: string | undefined, query: string): SearchRow<string>[] {
  const typed = milestoneFrom(query);
  const names = milestoneNames(board);
  const existing = ranked(names, (name) => name, query).map((name) => ({
    name: `${name === current ? '● ' : ''}${name}`, detail: '', choice: nameChoice(name),
  }));
  const fresh = 'refused' in typed || typed.milestone === undefined || names.includes(typed.milestone)
    ? []
    : [{ name: typed.milestone, detail: 'new milestone', choice: nameChoice(typed.milestone) }];
  const none = query.trim() === '' && current !== undefined ? [{ name: 'No milestone', detail: 'unplanned', choice: NONE }] : [];
  return [...existing, ...fresh, ...none];
}

export function nameOf(choice: string): string | undefined {
  return choice === NONE ? undefined : choice.slice(nameChoice('').length);
}
