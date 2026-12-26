import { clampIndex } from '../app/clamp-index';
import { MAIN_INDEX } from './terminals';

// How a project's terminals view is laid out, which the mouse and the keys both change and a restart
// puts back: where the line between main and the worker list sits, the order the workers are drawn in,
// and how much of the list's height each one takes. Main is always the left column; only the workers
// move. Every answer here is numbers in and numbers out — the view measures and draws, this decides.

// `split` is main's share of the view's width. `order` is the workers' numbers top to bottom; a number
// is which pane it is, never where it sits (pane-layout.ts), so the order is kept beside it rather than
// by renumbering. `weights` is each worker's share of the list by its number, like a session's `names`:
// null, or a number past the end, is the even share.
export type PaneLayout = { split: number; order: number[]; weights: (number | null)[] };

export const EVEN_SPLIT = 0.5;
// Main never narrower than a fifth of the view, nor the list: a column dragged to nothing is one you
// cannot find again to drag back.
const MIN_SPLIT = 0.2;
const MAX_SPLIT = 0.8;
const SPLIT_STEP = 0.05;
export const EVEN_WEIGHT = 1;
// Half an even share, a card's header, its padding and a whole message box: the same reason as MIN_SPLIT.
// The resize keys and the drag hold it both drawn and stored, so an unfold cannot leave a worker under it; a close can
// (keepOpen), and parseLayout keeps that.
const MIN_WEIGHT = 0.5;
// The open workers' weights add up to how many there are (keepOpen) and the keys and the drag keep that
// sum, so a weight past this needs a list of over thirty workers: it is a hand edit or a broken file.
const MAX_WEIGHT = 32;
const WEIGHT_STEP = 0.25;

export function evenLayout(): PaneLayout {
  return { split: EVEN_SPLIT, order: [], weights: [] };
}

export function clampSplit(split: number): number {
  return Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, split));
}

// The split a pointer at `pointerX` names, in a view `width` wide starting at `left`.
export function splitAt(pointerX: number, left: number, width: number): number {
  return width > 0 ? clampSplit((pointerX - left) / width) : EVEN_SPLIT;
}

export function weightOf(layout: PaneLayout, index: number): number {
  return layout.weights[index] ?? EVEN_WEIGHT;
}

// The workers in drawn order: those the layout already places, as it places them, then any it does not
// at the bottom in number order. A new worker therefore opens at the bottom of the list, and a page
// nobody has reordered reads in number order.
export function arrange(open: readonly number[], order: readonly number[]): number[] {
  const placed = order.filter((index, at) => open.includes(index) && order.indexOf(index) === at);
  return [...placed, ...open.filter((index) => !placed.includes(index)).sort((first, second) => first - second)];
}

// The saved order with the workers drawn now: every number keeps its place, an open one and one that is
// not (a pane being rebuilt as a Claude screen comes back where it was), and a new one goes last.
// Dropping a closed number is keepOpen's.
export function keptOrder(order: readonly number[], drawn: readonly number[]): number[] {
  return [...new Set([...order, ...drawn])];
}

// What the weights of `workers` are multiplied by to add up to how many there are.
function scaleOf(layout: PaneLayout, workers: readonly number[]): number {
  const total = workers.reduce((sum, index) => sum + weightOf(layout, index), 0);
  return total > 0 ? workers.length / total : 1;
}

// The layout with only the open workers' places and heights, so the next pane given a closed one's
// number opens at the bottom at the even height. The split is the page's, whoever is open. The open
// workers' weights are scaled to add up to their count, the units resizeDrawn's floor is in: two left
// at a quarter each would otherwise be stuck there, neither able to give the other anything.
export function keepOpen(layout: PaneLayout, open: readonly number[]): PaneLayout {
  const scale = scaleOf(layout, open);
  const length = Math.max(layout.weights.length, ...open.map((index) => index + 1));
  return {
    split: layout.split,
    order: layout.order.filter((index) => open.includes(index)),
    weights: Array.from({ length }, (_, index) => (open.includes(index) ? weightOf(layout, index) * scale : null)),
  };
}

// The factor from a stored weight to a drawn one for the workers in `order` not folded.
export function drawnScale(layout: PaneLayout, order: readonly number[], folded: (index: number) => boolean): number {
  return scaleOf(layout, order.filter((index) => !folded(index)));
}

// Each worker's weight as drawn, in `order`: the open ones' scaled to add up to how many there are.
// A flex grow under 1 in all hands out only that part of the free room, so a worker left alone at half
// a share, beside a folded one, would fill half the list and leave the rest blank.
export function drawnWeights(layout: PaneLayout, order: readonly number[], folded: (index: number) => boolean): number[] {
  const scale = drawnScale(layout, order, folded);
  return order.map((index) => weightOf(layout, index) * (folded(index) ? 1 : scale));
}

// resizePair on two stored weights, `delta` in drawn units. The floor holds drawn, so beside a folded
// worker neither draws under one nor stops at one it does not draw at, and stored, so neither draws
// under one once the folded worker opens again. The pair's stored sum is kept.
export function resizeDrawn(grown: number, partner: number, delta: number, scale: number): [number, number] {
  const [nextGrown, nextPartner] = resizePair(grown * scale, partner * scale, delta, MIN_WEIGHT * Math.max(1, scale));
  return [nextGrown / scale, nextPartner / scale];
}

// Weights by number with some of them set, the ones before a new number padded with the even share.
export function withWeights(weights: readonly (number | null)[], changes: readonly (readonly [number, number])[]): (number | null)[] {
  const length = Math.max(weights.length, ...changes.map(([index]) => index + 1));
  const set = new Map(changes);
  return Array.from({ length }, (_, index) => set.get(index) ?? weights[index] ?? null);
}

// A worker let go of at `row`, the place in the list as drawn (dragged one included) it would sit above,
// as drop-marker.ts's rowUnder measures it for the board's drag too.
export function moveTo(order: readonly number[], index: number, row: number): number[] {
  const from = order.indexOf(index);
  if (from === -1) return [...order];
  const rest = order.filter((each) => each !== index);
  const to = clampIndex(row > from ? row - 1 : row, rest.length);
  return [...rest.slice(0, to), index, ...rest.slice(to)];
}

// The move keys: one place up or down, stopping at the ends.
export function stepOrder(order: readonly number[], index: number, step: 1 | -1): number[] {
  const from = order.indexOf(index);
  if (from === -1) return [...order];
  return moveTo(order, index, step === 1 ? from + 2 : from - 1);
}

// A worker's edge that draws and takes no hold: a folded bar has no height to give, and one with no open
// worker below has nobody to trade with.
export function edgeStuck(order: readonly number[], folded: (index: number) => boolean, index: number): boolean {
  return folded(index) || openBelow(order, folded, index) === undefined;
}

// The next open worker below, the one the edge along a worker's foot trades height with. A folded worker
// is a bar of fixed height, so it has nothing to give; none at all is undefined.
export function openBelow(order: readonly number[], folded: (index: number) => boolean, index: number): number | undefined {
  const at = order.indexOf(index);
  return at === -1 ? undefined : order.slice(at + 1).find((each) => !folded(each));
}

// The worker the grow and shrink keys trade height with: the open one below, else the nearest open one
// above, so the keys still work at the bottom of the list where there is no edge to drag.
export function resizePartner(order: readonly number[], folded: (index: number) => boolean, index: number): number | undefined {
  const at = order.indexOf(index);
  if (at === -1) return undefined;
  return openBelow(order, folded, index) ?? order.slice(0, at).reverse().find((each) => !folded(each));
}

// Height moved from one worker to its partner, `delta` in weight: the two keep their sum, so the rest of
// the list does not move and a fourth worker still starts the scroll. Neither goes below `floor`, and
// one already under it (a close left it there) is never pushed further under, nor raised to it by a
// move the other way: the floor is the lower of the half and where it is now.
export function resizePair(grown: number, partner: number, delta: number, floor = MIN_WEIGHT): [number, number] {
  const total = grown + partner;
  const next = Math.min(total - Math.min(floor, partner), Math.max(Math.min(floor, grown), grown + delta));
  return [next, total - next];
}

// The grow and shrink keys on the pane you are in: main's column wider or narrower, or a worker taller
// or shorter against its resizePartner. Undefined when a worker has nobody to trade with.
export function resizeLayout(layout: PaneLayout, order: readonly number[], folded: (index: number) => boolean, focused: number, step: 1 | -1): PaneLayout | undefined {
  if (focused === MAIN_INDEX) return { ...layout, split: clampSplit(layout.split + step * SPLIT_STEP) };
  const partner = resizePartner(order, folded, focused);
  if (partner === undefined) return undefined;
  const scale = drawnScale(layout, order, folded);
  const [grown, given] = resizeDrawn(weightOf(layout, focused), weightOf(layout, partner), step * WEIGHT_STEP, scale);
  return { ...layout, weights: withWeights(layout.weights, [[focused, grown], [partner, given]]) };
}

// A layout as it was saved, which an older version or a hand edit may have left in any shape:
// whatever is not a sound value is the even one, so a bad field costs that field and nothing else.
export function parseLayout(stored: unknown): PaneLayout {
  const { split, order, weights } = (stored ?? {}) as { split?: unknown; order?: unknown; weights?: unknown };
  const isIndex = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0;
  return {
    split: typeof split === 'number' && Number.isFinite(split) ? clampSplit(split) : EVEN_SPLIT,
    order: (Array.isArray(order) ? order : []).filter(isIndex),
    weights: (Array.isArray(weights) ? weights : []).map((weight) => (
      typeof weight === 'number' && Number.isFinite(weight) && weight > 0 && weight <= MAX_WEIGHT ? weight : null
    )),
  };
}
