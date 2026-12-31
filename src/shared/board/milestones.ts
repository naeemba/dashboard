import { allCards, cardsInReview, isFinishedColumn, nextColumnIndex, type Board, type Card } from './board';
import type { Refused } from '../app/bridge';
import { isRecord } from '../app/is-record';

// A milestone is only a name a card carries (board-decision-13): the board knows nothing of versions,
// tags or branches. One slash makes a parent and a child, `v3/beta` under `v3` (board-decision-14).

// What the board shows: every card, the cards with no milestone, or one milestone's (a parent's
// takes its children's too).
export type MilestoneView = { kind: 'all' } | { kind: 'unplanned' } | { kind: 'named'; name: string };
export const ALL_CARDS: MilestoneView = { kind: 'all' };
export const UNPLANNED: MilestoneView = { kind: 'unplanned' };

const SEPARATOR = '/';

// What a typed milestone means: a name, a parent and a child, or undefined for an empty box, which
// clears it. Each side of the slash is trimmed and its spaces run together, so `v3 / beta` is `v3/beta`
// and the same name typed twice is one milestone. Every door that takes typed text asks here.
export function milestoneFrom(text: string): { milestone: string | undefined } | Refused {
  const parts = text.split(SEPARATOR).map((part) => part.trim().replace(/\s+/g, ' '));
  if (parts.length === 1 && parts[0] === '') return { milestone: undefined };
  if (parts.length > 2 || parts.includes('')) {
    return { refused: `not a milestone: ${text.trim()}; a name such as 2.85, or a parent and a child such as v3/beta` };
  }
  return { milestone: parts.join(SEPARATOR) };
}

// What a card file says, read the way the box reads it. A number is a name: YAML reads a hand-written
// `milestone: 2.85` as one, and `2.80` as 2.8, so a name ending in 0 wants quotes. One no box would
// accept is no milestone rather than a dropped card.
export function storedMilestone(value: unknown): string | undefined {
  const text = typeof value === 'number' ? String(value) : value;
  if (typeof text !== 'string') return undefined;
  const read = milestoneFrom(text);
  return 'refused' in read ? undefined : read.milestone;
}

// `v3` for `v3/beta`, and a name with no slash for itself.
export function parentOf(name: string): string {
  return name.split(SEPARATOR)[0];
}

export function inMilestone(card: Card, view: MilestoneView): boolean {
  if (view.kind === 'all') return true;
  if (view.kind === 'unplanned') return card.milestone === undefined;
  return card.milestone !== undefined && (card.milestone === view.name || card.milestone.startsWith(`${view.name}${SEPARATOR}`));
}

export function sameView(first: MilestoneView, second: MilestoneView): boolean {
  return first.kind === second.kind && (first.kind !== 'named' || second.kind !== 'named' || first.name === second.name);
}

export function viewLabel(view: MilestoneView): string {
  return view.kind === 'named' ? view.name : view.kind;
}

const byName = (first: string, second: string) => first.localeCompare(second, undefined, { numeric: true });

// Every name on the board, a parent a child implies among them, each parent followed by its children.
export function milestoneNames(board: Board): string[] {
  const names = new Set(allCards(board).flatMap((card) => (card.milestone === undefined ? [] : [card.milestone, parentOf(card.milestone)])));
  const parents = [...names].filter((name) => parentOf(name) === name).sort(byName);
  return parents.flatMap((parent) => [parent, ...[...names].filter((name) => name !== parent && parentOf(name) === parent).sort(byName)]);
}

// A closed parent closes its children with it.
export function isClosed(name: string, closed: readonly string[]): boolean {
  return closed.includes(name) || closed.includes(parentOf(name));
}

export type SwitcherRow = { view: MilestoneView; label: string; child: boolean; open: number };

// The cards in a view that are neither finished nor cancelled: what the switcher counts beside each row.
function openCount(board: Board, view: MilestoneView): number {
  return board.columns.reduce((sum, column, index) => (isFinishedColumn(board, index)
    ? sum
    : sum + column.cards.filter((card) => inMilestone(card, view)).length), 0);
}

// What the switcher offers, in the order the cycle key walks it: each open milestone, a child under its
// parent, then unplanned and all.
export function switcherRows(board: Board, closed: readonly string[]): SwitcherRow[] {
  const named = milestoneNames(board).filter((name) => !isClosed(name, closed)).map((name): SwitcherRow => {
    const view: MilestoneView = { kind: 'named', name };
    return { view, label: name, child: parentOf(name) !== name, open: openCount(board, view) };
  });
  return [
    ...named,
    { view: UNPLANNED, label: 'unplanned', child: false, open: openCount(board, UNPLANNED) },
    { view: ALL_CARDS, label: 'all', child: false, open: openCount(board, ALL_CARDS) },
  ];
}

// The view the board draws: the one remembered while the switcher still offers it, else every card,
// since a milestone closed or emptied elsewhere must not leave the columns blank with nothing saying why.
export function shownView(board: Board, closed: readonly string[], remembered: MilestoneView): MilestoneView {
  if (remembered.kind !== 'named') return remembered;
  return milestoneNames(board).includes(remembered.name) && !isClosed(remembered.name, closed) ? remembered : ALL_CARDS;
}

export function nextView(rows: readonly SwitcherRow[], current: MilestoneView): MilestoneView {
  const at = rows.findIndex((row) => sameView(row.view, current));
  return rows[(at + 1) % rows.length].view;
}

// The view that shows a card picked by the search: the one shown when it is in it, else its own
// milestone, unplanned for none, and all for a closed one.
export function viewShowing(card: Card, view: MilestoneView, closed: readonly string[]): MilestoneView {
  if (inMilestone(card, view)) return view;
  if (card.milestone === undefined) return UNPLANNED;
  return isClosed(card.milestone, closed) ? ALL_CARDS : { kind: 'named', name: card.milestone };
}

// What the status line says about a view. `total` leaves cancelled cards out: they will not be done.
// `needsYou` counts the cards needingYou names. `next` is the first card with no branch in
// `nextFrom`, the last not started column (undefined on a board with none): one with a branch is
// already started, and can stay in that column.
export type MilestoneStatus = { done: number; total: number; needsYou: number; next: Card | undefined; nextFrom: string | undefined };
export type Waiting = { asking: ReadonlySet<string>; failing: ReadonlySet<string>; ended: ReadonlySet<string> };

// The cards waiting on you, by id: in the column for open pull requests, worked by a pane asking you
// something, with a pull request whose checks failed, or left in its column by a run that ended. The
// status line counts them and the `needs me` filter keeps them.
export function needingYou(board: Board, waiting: Waiting): Set<string> {
  return new Set([...cardsInReview(board).map((card) => card.id), ...waiting.asking, ...waiting.failing, ...waiting.ended]);
}

const cardsInView = (board: Board, index: number, view: MilestoneView): Card[] =>
  (board.columns[index]?.cards ?? []).filter((card) => inMilestone(card, view));

// The view's finished cards, and all of them but the cancelled.
export function milestoneCounts(board: Board, view: MilestoneView): { done: Card[]; counted: Card[] } {
  return {
    done: board.columns.flatMap((column, index) => (column.type === 'finished' ? cardsInView(board, index, view) : [])),
    counted: board.columns.flatMap((column, index) => (column.type === 'cancelled' ? [] : cardsInView(board, index, view))),
  };
}

export function milestoneStatus(board: Board, view: MilestoneView, waiting: Waiting): MilestoneStatus {
  const { done: doneCards, counted } = milestoneCounts(board, view);
  const done = doneCards.length;
  const needing = needingYou(board, waiting);
  const needsYou = counted.filter((card) => needing.has(card.id)).length;
  const nextFrom = nextColumnIndex(board);
  return { done, total: counted.length, needsYou, next: cardsInView(board, nextFrom, view).find((card) => card.branch === undefined), nextFrom: board.columns[nextFrom]?.name };
}

// `3/12 done · 2 need you · next: <title>`, the title last so a narrow window cuts it first.
export function statusText(status: MilestoneStatus): string {
  return [
    `${status.done}/${status.total} done`,
    ...(status.needsYou === 0 ? [] : [`${status.needsYou} need${status.needsYou === 1 ? 's' : ''} you`]),
    ...(status.nextFrom === undefined ? [] : [status.next === undefined ? `no next card in ${status.nextFrom}` : `next: ${status.next.title}`]),
  ].join(' · ');
}

// The remembered view, as kept in the window's storage. Anything it cannot read is every card.
export function viewFromStored(text: string | null): MilestoneView {
  try {
    const value: unknown = JSON.parse(text ?? '');
    if (!isRecord(value)) return ALL_CARDS;
    if (value.kind === 'unplanned') return UNPLANNED;
    if (value.kind === 'named' && typeof value.name === 'string') return { kind: 'named', name: value.name };
  } catch {
    // Nothing kept yet, or not ours.
  }
  return ALL_CARDS;
}

// The closed milestones kept in storage: only the names in it, none when it is not a list of them.
export function closedFromStored(text: string | null): string[] {
  try {
    const value: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(value) ? value.filter((name): name is string => typeof name === 'string') : [];
  } catch {
    return [];
  }
}
