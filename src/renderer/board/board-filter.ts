import type { Action } from '../../shared/keys/actions';
import { timeOf } from '../../shared/app/age';
import { isRecord } from '../../shared/app/is-record';
import { cardAt, childrenOf, isFinishedColumn, PRIORITIES, type Board, type Card, type Priority, type Selection } from '../../shared/board/board';
import { clampIndex } from '../../shared/app/clamp-index';
import type { Direction } from '../../shared/panes/terminals';
import { ALL_CARDS, inMilestone, needingYou, type MilestoneView, type Waiting } from '../../shared/board/milestones';
import type { WorktreeEntry } from '../../shared/app/bridge';
import type { PullRequestShown } from '../../shared/board/pull-request-status';
import { finishedStamp, sortedRows, type BoardSort } from './board-sort';

// What the board is narrowed to. Kept per project in the window's storage until it is reset, so
// leaving the board and coming back finds it as you left it; never written to the file.
export type Presence = 'any' | 'has' | 'none';
export type Family = 'any' | 'top-level' | 'subtasks' | 'parents';
export type Age = 'any' | 'day' | 'week' | 'month' | 'older';
// The questions asked most, one toggle each, listed before the fields.
export type QuickFilter = 'needs-me' | 'running' | 'changed-today';
export const QUICK_FILTERS: readonly QuickFilter[] = ['needs-me', 'running', 'changed-today'];
export const QUICK_WORDS: Record<QuickFilter, string> = { 'needs-me': 'needs me', running: 'running', 'changed-today': 'changed today' };

export type BoardFilter = {
  // Every one on must hold, as every field must.
  quick: QuickFilter[];
  // Looked for in the title, the description, the comments and the branch.
  text: string;
  // Empty means every priority. A list rather than one level, because "urgent or high" is the
  // question a messy Todo is usually asked.
  priorities: Priority[];
  family: Family;
  branch: Presence;
  pullRequest: Presence;
  comments: Presence;
  created: Age;
  updated: Age;
};

// The order Left and Right walk each choice in.
export const PRESENCES: readonly Presence[] = ['any', 'has', 'none'];
export const FAMILIES: readonly Family[] = ['any', 'top-level', 'subtasks', 'parents'];
export const AGES: readonly Age[] = ['any', 'day', 'week', 'month', 'older'];

const DAY = 86_400_000;
// How far back each window reaches. `older` is the far side of `month`, so a card is in one of the two.
const WINDOW_DAYS: Record<Exclude<Age, 'any' | 'older'>, number> = { day: 1, week: 7, month: 30 };

export function emptyFilter(): BoardFilter {
  return {
    quick: [], text: '', priorities: [], family: 'any', branch: 'any', pullRequest: 'any', comments: 'any',
    created: 'any', updated: 'any',
  };
}

// Asked of the summary rather than of each field again, so a field the button would not mention can
// never leave the board narrowed with nothing on screen saying so.
export function isFilterActive(filter: BoardFilter): boolean {
  return filterParts(filter).length > 0;
}

function present(presence: Presence, has: boolean): boolean {
  return presence === 'any' || (presence === 'has') === has;
}

// A card with no stamp has an unknown age, which is no age at all: it matches only `any`. Placing it
// anywhere else would be a guess dressed as a fact.
function aged(age: Age, stamp: string | undefined, now: number): boolean {
  if (age === 'any') return true;
  const time = timeOf(stamp);
  if (time === undefined) return false;
  const days = (now - time) / DAY;
  return age === 'older' ? days > WINDOW_DAYS.month : days <= WINDOW_DAYS[age];
}

function inFamily(board: Board, card: Card, wanted: Family): boolean {
  switch (wanted) {
    case 'any': return true;
    case 'top-level': return card.parent === null;
    case 'subtasks': return card.parent !== null;
    case 'parents': return childrenOf(board, card.id).length > 0;
  }
}

function written(card: Card): string {
  return [card.title, card.notes, card.branch ?? '', card.milestone ?? '', ...(card.comments ?? []).map((comment) => comment.body)]
    .join('\n').toLowerCase();
}

// What a quick filter reads that the file does not hold: which cards wait on you — in Review with no
// pane reviewing them, worked by a pane asking you something, or with a failed check — and which have
// an agent in a pane at work on them. Asked of the renderer's records on every draw.
export type CardFacts = { needsMe: ReadonlySet<string>; running: ReadonlySet<string> };
export const NO_FACTS: CardFacts = { needsMe: new Set(), running: new Set() };

export function cardFacts(
  board: Board, waiting: Waiting, entries: readonly WorktreeEntry[], pullRequests: Record<string, PullRequestShown>,
): CardFacts {
  const failed = Object.keys(pullRequests).filter((id) => pullRequests[id].status === 'failed');
  return {
    needsMe: new Set([...needingYou(board, waiting), ...failed]),
    running: new Set(entries.filter((entry) => entry.pane !== null).map((entry) => entry.cardId)),
  };
}

// Today is since local midnight, the day on your calendar, unlike the age filter's last 24 hours.
function changedToday(card: Card, now: number): boolean {
  const changed = timeOf(card.updatedAt);
  return changed !== undefined && changed >= new Date(now).setHours(0, 0, 0, 0);
}

function quickMatches(card: Card, quick: QuickFilter, facts: CardFacts, now: number): boolean {
  switch (quick) {
    case 'needs-me': return facts.needsMe.has(card.id);
    case 'running': return facts.running.has(card.id);
    case 'changed-today': return changedToday(card, now);
  }
}

export function cardMatches(board: Board, card: Card, filter: BoardFilter, now: number, facts: CardFacts = NO_FACTS): boolean {
  const text = filter.text.trim().toLowerCase();
  return filter.quick.every((quick) => quickMatches(card, quick, facts, now))
    && (text === '' || written(card).includes(text))
    && (filter.priorities.length === 0 || filter.priorities.includes(card.priority))
    && inFamily(board, card, filter.family)
    && present(filter.branch, card.branch !== undefined)
    && present(filter.pullRequest, card.pullRequest !== undefined)
    && present(filter.comments, (card.comments ?? []).length > 0)
    && aged(filter.created, card.createdAt, now)
    && aged(filter.updated, card.updatedAt, now);
}

// How long Done and Cancelled show a card after it finished, while no filter is on
// (board-decision-16). Seven hundred finished cards buried the few you came for.
export const FINISHED_SHOWN_DAYS = 14;

// A card with no stamp is kept: hiding it would be a guess that it is old.
function finishedRecently(card: Card, now: number): boolean {
  const finished = timeOf(finishedStamp(card));
  return finished === undefined || now - finished <= FINISHED_SHOWN_DAYS * DAY;
}

// Besides the filter, what decides the rows drawn: the milestone shown, the facts a quick filter
// reads, and the order.
export type Showing = { view: MilestoneView; facts: CardFacts; sort: BoardSort };
export const WHOLE_BOARD: Showing = { view: ALL_CARDS, facts: NO_FACTS, sort: 'own' };

// The real index of every card the filter keeps in the milestone shown, column by column, in the
// file's order. The selection stays a real index, so every operation in board.ts works unchanged; this
// is what the view draws and steps over. A filter that is on reaches every finished card, however old.
export function visibleRows(board: Board, filter: BoardFilter, now: number, showing: Showing = WHOLE_BOARD): number[][] {
  const cut = !isFilterActive(filter);
  return board.columns.map((column, columnIndex) => {
    const aged = cut && isFinishedColumn(board, columnIndex);
    return column.cards.flatMap((card, index) => (
      cardMatches(board, card, filter, now, showing.facts) && inMilestone(card, showing.view)
        && (!aged || finishedRecently(card, now)) ? [index] : []));
  });
}

const PRESENCE_WORDS: Record<Exclude<Presence, 'any'>, string> = { has: 'has', none: 'no' };
// The windows in words, for the button and the dialog alike. `day` is the last 24 hours, not since
// midnight, so it is never called today.
export const AGE_WORDS: Record<Exclude<Age, 'any'>, string> = {
  day: 'in the last day', week: 'in the last 7 days', month: 'in the last 30 days', older: 'over 30 days ago',
};

function presenceWords(presence: Presence, noun: string): string {
  return presence === 'any' ? '' : `${PRESENCE_WORDS[presence]} ${noun}`;
}

function ageWords(age: Age, verb: string): string {
  return age === 'any' ? '' : `${verb} ${AGE_WORDS[age]}`;
}

// What the filter button says: only the fields that narrow anything, in the dialog's order, one part
// each, so their number is how many filters are on. None means the filter keeps every card.
export function filterParts(filter: BoardFilter): string[] {
  const text = filter.text.trim();
  return [
    ...QUICK_FILTERS.filter((quick) => filter.quick.includes(quick)).map((quick) => QUICK_WORDS[quick]),
    text === '' ? '' : `"${text}"`,
    PRIORITIES.filter((priority) => filter.priorities.includes(priority)).join(', '),
    filter.family === 'any' ? '' : filter.family,
    presenceWords(filter.branch, 'branch'),
    presenceWords(filter.pullRequest, 'pull request'),
    presenceWords(filter.comments, 'comments'),
    ageWords(filter.created, 'created'),
    ageWords(filter.updated, 'updated'),
  ].filter((part) => part !== '');
}

export function filterSummary(filter: BoardFilter): string {
  return filterParts(filter).join(' · ');
}

// The filter as kept in the window's storage. A field it cannot read is that field's `any`, so a
// stored filter from before a field existed, or a hand-edited one, still narrows by what it can.
export function filterFromStored(text: string | null): BoardFilter {
  const empty = emptyFilter();
  let read: unknown;
  try {
    read = JSON.parse(text ?? 'null');
  } catch {
    return empty;
  }
  if (!isRecord(read)) return empty;
  const stored = read;
  const listOf = <T>(value: unknown, known: readonly T[]): T[] => (Array.isArray(value) ? known.filter((item) => value.includes(item)) : []);
  const oneOf = <T>(value: unknown, known: readonly T[], fallback: T): T => known.find((item) => item === value) ?? fallback;
  return {
    quick: listOf(stored.quick, QUICK_FILTERS),
    text: typeof stored.text === 'string' ? stored.text : '',
    priorities: listOf(stored.priorities, PRIORITIES),
    family: oneOf(stored.family, FAMILIES, empty.family),
    branch: oneOf(stored.branch, PRESENCES, empty.branch),
    pullRequest: oneOf(stored.pullRequest, PRESENCES, empty.pullRequest),
    comments: oneOf(stored.comments, PRESENCES, empty.comments),
    created: oneOf(stored.created, AGES, empty.created),
    updated: oneOf(stored.updated, AGES, empty.updated),
  };
}

// A selection on a card the filter hides moves to the first card it keeps in that column. A column
// keeping nothing rests on row 0; the view refuses card keys there, since row 0 may be a hidden card.
export function settleSelection(visible: number[][], selection: Selection): Selection {
  const rows = visible[selection.column] ?? [];
  if (rows.includes(selection.card)) return selection;
  const card = rows[0] ?? 0;
  // The same object when nothing moves, because render settles on every draw.
  return card === selection.card ? selection : { column: selection.column, card };
}

// The rows with the selected card among them, whatever the filter says. A card you are typing into
// stays on screen until you finish — a blank new card matches no text, and its box would never draw.
export function keepingRow(visible: number[][], selection: Selection): number[][] {
  const rows = visible[selection.column];
  if (rows === undefined || rows.includes(selection.card)) return visible;
  return visible.map((entry, column) => (column === selection.column
    ? [...entry, selection.card].sort((first, second) => first - second)
    : entry));
}

// The arrows over a filtered board. Up and down walk the rows the filter keeps; left and right keep
// your place among them in the next column, clamped to how many it shows.
export function stepSelection(visible: number[][], selection: Selection, direction: Direction): Selection {
  const here = visible[selection.column] ?? [];
  const position = Math.max(0, here.indexOf(selection.card));
  if (direction === 'up' || direction === 'down') {
    const next = here[clampIndex(position + (direction === 'down' ? 1 : -1), here.length - 1)];
    return next === undefined ? selection : { column: selection.column, card: next };
  }
  const column = clampIndex(selection.column + (direction === 'right' ? 1 : -1), visible.length - 1);
  if (column === selection.column) return selection;
  const there = visible[column];
  return { column, card: there[clampIndex(position, there.length - 1)] ?? 0 };
}

// Shift+Up and Shift+Down while filtered: the row to hand dropCard so the card trades places with the
// next card you can see, not with one the filter hides. dropCard reads a row as "before the card now
// there", so going down is one past the neighbour. Null when there is nothing that way.
export function reorderRow(visible: number[][], selection: Selection, direction: 'up' | 'down'): number | null {
  const rows = visible[selection.column] ?? [];
  const position = rows.indexOf(selection.card);
  if (position === -1) return null;
  const neighbour = rows[position + (direction === 'down' ? 1 : -1)];
  if (neighbour === undefined) return null;
  return direction === 'down' ? neighbour + 1 : neighbour;
}

// A drag measures rows among the cards on screen; dropCard wants a row of the whole column. Past the
// last card shown is just after it, not the end of the column, which may be a run of hidden cards.
export function realRow(visible: number[][], column: number, visibleRow: number, columnLength: number): number {
  const rows = visible[column] ?? [];
  if (visibleRow < rows.length) return rows[visibleRow];
  return rows.length === 0 ? columnLength : rows[rows.length - 1] + 1;
}

// Shift+Left and Shift+Right while filtered: the row in the next column that keeps the card at its
// place on screen, the same row a drag to that spot gives. Its real row would land it under cards it
// sat above, because the rows the filter hides above it count there and not on screen.
export function sideRow(visible: number[][], selection: Selection, target: number, columnLength: number): number {
  const position = Math.max(0, (visible[selection.column] ?? []).indexOf(selection.card));
  return realRow(visible, target, position, columnLength);
}

// The board keys that act on the selected card rather than on the board or the column. Moving,
// renaming, deleting a card the filter hides would be acting on a card you cannot see.
const CARD_ACTIONS: readonly Action['kind'][] = [
  'board-move', 'board-attach', 'board-detach', 'board-edit', 'board-priority', 'board-delete', 'board-open',
  'board-mark', 'board-milestone-set',
];

// Whether this key would land on a card the filter or the milestone shown is hiding. Only happens in
// a column where they keep nothing, which still selects row 0 — and row 0 is a real card.
export function actsOnHiddenCard(board: Board, visible: number[][], selection: Selection, kind: Action['kind']): boolean {
  return CARD_ACTIONS.includes(kind)
    && cardAt(board, selection) !== undefined
    && !(visible[selection.column] ?? []).includes(selection.card);
}

// What a column hidden for each reason says on it, and what a card key refused there says.
export const HIDDEN_WORDS: Record<'filter' | 'milestone' | 'age', { empty: (shown: string) => string; refusal: (shown: string) => string }> = {
  filter: {
    empty: () => 'No card matches the filter',
    refusal: () => 'The filter hides every card in this column — Shift+F shows them again',
  },
  milestone: {
    empty: (shown) => `None in ${shown}`,
    refusal: (shown) => `None of this column's cards are ${shown === 'unplanned' ? 'unplanned' : `in ${shown}`} — M or Shift+M shows another milestone`,
  },
  age: {
    empty: () => `None finished in the last ${FINISHED_SHOWN_DAYS} days`,
    refusal: () => `Nothing here finished in the last ${FINISHED_SHOWN_DAYS} days — / or a filter reaches older cards`,
  },
};

// What hides a column actsOnHiddenCard refuses in, so the refusal names the key that shows its cards:
// the milestone when none of them is in the one shown, else the filter when one is on, else their age.
export function whatHidesColumn(board: Board, filter: BoardFilter, shown: MilestoneView, column: number): 'filter' | 'milestone' | 'age' {
  if (!(board.columns[column]?.cards ?? []).some((card) => inMilestone(card, shown))) return 'milestone';
  return isFilterActive(filter) ? 'filter' : 'age';
}

// Whether the selected card stays drawn whatever the filter says. While a box is open — or about to
// open, as `n` does on a blank card no filter matches — it is the card being typed into, and moving
// the selection off it would put the box on a card you did not open. The card you last changed stays
// too, until the selection leaves it: `p` that takes it out of an `urgent` filter would otherwise hand
// the selection to another card, and the second `p` would change that one.
export function keepsSelection(board: Board, selection: Selection, typing: boolean, changedCardId: string | null): boolean {
  return typing || (changedCardId !== null && cardAt(board, selection)?.id === changedCardId);
}

// What the board draws and where the selection rests, once per render.
export function rowsToDraw(
  visible: number[][], selection: Selection, keep: boolean,
): { visible: number[][]; selection: Selection } {
  if (keep) return { visible: keepingRow(visible, selection), selection };
  return { visible, selection: settleSelection(visible, selection) };
}

// What one render draws: the rows the filter keeps, with the selected card kept among them while
// keepsSelection says so, and where the selection rests. The redraw and the arrow keys both ask here,
// so a new reason to keep a card cannot reach one of them alone.
// Sorted before the selection settles, so it settles on the top card drawn, and again after, so a
// card kept on screen sits where the sort puts it.
export function drawnRows(
  board: Board, filter: BoardFilter, now: number, selection: Selection, typing: boolean, changedCardId: string | null,
  showing: Showing = WHOLE_BOARD,
): { visible: number[][]; selection: Selection } {
  const order = (rows: number[][]) => rows.map((column, index) => sortedRows(board, index, column, showing.sort));
  const sorted = order(visibleRows(board, filter, now, showing));
  const drawn = rowsToDraw(sorted, selection, keepsSelection(board, selection, typing, changedCardId));
  return drawn.visible === sorted ? drawn : { visible: order(drawn.visible), selection: drawn.selection };
}

// Whether an arrow key can leave every card on screen and only move the highlight: the rows the board
// would draw now are the rows it drew, and the selected card is among them. A full redraw per
// arrow is what docs/performance/history.md measured at about 90 ms a press. The selection stepping off
// a card a filter only kept because you had just changed it takes that card off screen: a redraw.
export function movesHighlightOnly(
  drawnBefore: number[][], drawn: { visible: number[][]; selection: Selection }, selection: Selection,
): boolean {
  return (drawn.visible[selection.column] ?? []).includes(selection.card)
    && JSON.stringify(drawn.visible) === JSON.stringify(drawnBefore);
}

// The card a change acted on, for keepsSelection to hold on screen: the selected card if the change
// made or altered it, or if it was already the one selected. A delete leaves the selection on the
// neighbour that slid into the gap, untouched and not selected before, so that one gets null — or a
// filter hiding it would keep it drawn and selected after you deleted something else. Unchanged cards
// keep their object across a change in board.ts, so identity is what says a card was touched.
export function changedCardIdAfter(before: Board, beforeSelection: Selection, after: Board, afterSelection: Selection): string | null {
  const card = cardAt(after, afterSelection);
  if (!card) return null;
  const earlier = before.columns.flatMap((column) => column.cards).find((entry) => entry.id === card.id);
  return earlier !== card || cardAt(before, beforeSelection)?.id === card.id ? card.id : null;
}

// The selected card when the filter does not match it, which is the one a change left drawn only
// because you were on it. The board says so, or the card vanishes the moment you step off it. Not
// while you are typing into it: `n` opens a blank card no text filter matches, and the warning that
// counts is the one after Enter, about the title you wrote.
export function hiddenSelectedCard(
  board: Board, selection: Selection, filter: BoardFilter, now: number, typing: boolean, facts: CardFacts = NO_FACTS,
): Card | undefined {
  if (typing) return undefined;
  const card = cardAt(board, selection);
  return card && !cardMatches(board, card, filter, now, facts) ? card : undefined;
}

// The filter once you have picked a card by name in the search. A filter hiding it would settle the
// selection onto some other card, so it is dropped.
export function filterAfterPicking(board: Board, card: Card, filter: BoardFilter, now: number, facts: CardFacts = NO_FACTS): BoardFilter {
  return cardMatches(board, card, filter, now, facts) ? filter : emptyFilter();
}

// The row of the card above the selection on screen, for Tab to attach to, or -1 when nothing you
// can see is above it. Under a filter the card directly above in the column may be one it hides.
export function rowAbove(visible: number[][], selection: Selection): number {
  const rows = visible[selection.column] ?? [];
  const position = rows.indexOf(selection.card);
  return position > 0 ? rows[position - 1] : -1;
}
