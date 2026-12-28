import type { Mode } from '../keys/modes';
import { MAIN_INDEX } from './terminals';

// The two sides of a page: main on the left, the view on the right. Where the line between them may sit,
// which views main stands beside, and which side has the keyboard. The page draws them
// (page-sides-view.ts); every rule about the two is here (app-decision-4).

export type Side = 'main' | 'view';

// `split` everywhere is main's share of the width the two share.
export const EVEN_SPLIT = 0.5;
// Neither side under a fifth: one dragged to nothing is one you cannot find again to drag back.
const MIN_SPLIT = 0.2;
const MAX_SPLIT = 0.8;
const SPLIT_STEP = 0.05;

export function clampSplit(split: number): number {
  return Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, split));
}

// The split a pointer at `pointerX` names, where the two share `width` starting at `left`.
export function splitAt(pointerX: number, left: number, width: number): number {
  return width > 0 ? clampSplit((pointerX - left) / width) : EVEN_SPLIT;
}

// The grow and shrink keys pressed in main.
export function stepSplit(split: number, step: 1 | -1): number {
  return clampSplit(split + step * SPLIT_STEP);
}

export function standsBesideMain(mode: Mode): boolean {
  return mode === 'terminals';
}

// `focused` is the pane the page last had the keyboard in, which it keeps while a view without main is up.
export function sideWithKeyboard(mode: Mode, focused: number, hasMain: boolean): Side {
  return hasMain && standsBesideMain(mode) && focused === MAIN_INDEX ? 'main' : 'view';
}
