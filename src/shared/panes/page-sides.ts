import type { Mode } from '../keys/modes';
import { MAIN_INDEX, isWorker } from './terminals';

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

// Every view of a project, and the manager's terminals: its other sections have the page to themselves.
export function standsBesideMain(mode: Mode, isProject: boolean): boolean {
  return isProject || mode === 'terminals';
}

// Whether the view can have the page to itself. The workers' side with none open has nothing to look at and
// nothing to take the keyboard.
export function canStandAlone(mode: Mode, hasOpenWorker: boolean): boolean {
  return mode !== 'terminals' || hasOpenWorker;
}

// `focused` is the pane, main or a worker, that last had the keyboard, and `side` the side of the page that
// did. The two part on a view with no panes: on the board after a worker, `focused` is still that worker.
export type PageKeyboard = { focused: number; side: Side };

export function sideWithKeyboard(
  { mode, isProject, hasMain }: { mode: Mode; isProject: boolean; hasMain: boolean }, { focused, side }: PageKeyboard,
): Side {
  if (!hasMain || !standsBesideMain(mode, isProject)) return 'view';
  if (mode !== 'terminals') return side;
  return focused === MAIN_INDEX ? 'main' : 'view';
}

// The worker the keyboard goes to on the workers' side: the one it was last in, else the top one, and main
// when there is none. `open` is the open workers top to bottom.
export function workerToLandOn(open: readonly number[], lastWorker: number): number {
  return open.includes(lastWorker) ? lastWorker : open.find(isWorker) ?? MAIN_INDEX;
}
