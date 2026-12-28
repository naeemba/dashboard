import { createDropMarker } from '../app/drop-marker';
import {
  arrange, drawnScale, drawnWeights, edgeStuck, keptOrder, moveTo, openBelow, resizeLayout, stepOrder,
} from '../../shared/panes/pane-arrangement';
import { splitAt } from '../../shared/panes/page-sides';
import { cancelledEdgeDrag, edgeDragWeights, startEdgeDrag, type EdgeDrag } from './edge-drag';
import type { Page } from '../app/page';
import { icon } from '../app/icons';
import { fitPanes, focusPane, type Pane } from './pane';
import { onDrag } from '../app/pointer-drag';

// The terminals view's layout drawn, and the mouse and keys that change it: the line between main and
// the workers, a grip that drags a worker to another place in the list, and an edge under each worker
// that trades height with the open one below. Every number is pane-arrangement.ts's; this measures and
// draws.
//
// A worker's place is the flex `order` of its box, not where the box sits among its siblings: moving a
// box in the DOM takes the keyboard out of it and reloads anything framed inside it.

function foldedOn(page: Page): (index: number) => boolean {
  return (index) => page.panes.find((each) => each.index === index)?.folded === true;
}

// The open workers' numbers, top to bottom as drawn.
function openOrder(page: Page): number[] {
  return page.panes.map((each) => each.index);
}

// A layout changed by a drag or a key, drawn, the terminals fitted to it, and saved.
function commitLayout(page: Page, changed: () => void): void {
  drawArrangement(page);
  fitPanes(page.panes);
  changed();
}

// The layout onto the page: main's share of the width, each worker's height and place, and page.panes
// sorted to match, which is what the focus keys walk. A number the layout places that is not open now
// keeps its place in the order, so a pane rebuilt as a Claude screen comes back where it was.
export function drawArrangement(page: Page): void {
  page.views.terminals?.style.setProperty('--main-share', String(page.layout.split));
  const drawn = arrange(openOrder(page), page.layout.order);
  page.layout.order = keptOrder(page.layout.order, drawn);
  page.panes.sort((first, second) => drawn.indexOf(first.index) - drawn.indexOf(second.index));
  const folded = foldedOn(page);
  const weights = drawnWeights(page.layout, drawn, folded);
  page.panes.forEach((pane, at) => {
    pane.element.style.order = String(at);
    pane.element.style.setProperty('--weight', String(weights[at]));
    // The last worker has no line under it.
    const edge = pane.element.querySelector<HTMLElement>('.pane-resize');
    if (!edge) return;
    edge.hidden = at === page.panes.length - 1;
    edge.classList.toggle('stuck', edgeStuck(drawn, folded, pane.index));
  });
}

// The line between main and the worker list.
export function addSplit(page: Page, view: HTMLElement, changed: () => void): void {
  const split = document.createElement('div');
  split.className = 'pane-split';
  view.append(split);
  let startSplit = page.layout.split;
  onDrag(split, () => {
    startSplit = page.layout.split;
    return true;
  }, (event) => {
    const box = view.getBoundingClientRect();
    page.layout.split = splitAt(event.clientX, box.left, box.width);
    drawArrangement(page);
  }, (commit) => {
    if (!commit) page.layout.split = startSplit;
    // Saved either way: a redraw mid-drag may have saved the half-dragged split.
    commitLayout(page, changed);
  });
}

// The keyboard onto a worker the mouse took hold of, the way a click on a row selects it first. A
// folded one cannot take it and is left where it is.
function select(pane: Pane): void {
  if (!pane.folded) focusPane(pane);
}

// A worker's grip, among its header's buttons, and the edge in the gap under its card.
export function addWorkerHandles(page: Page, pane: Pane, controls: HTMLElement, changed: () => void): void {
  // Out of the Tab order: it does nothing from the keyboard, where Alt+Shift+K and J move the worker.
  const grip = document.createElement('button');
  grip.type = 'button';
  grip.tabIndex = -1;
  grip.className = 'pane-grip';
  grip.title = 'Drag to move';
  grip.append(icon('grip'));
  controls.prepend(grip);
  const marker = createDropMarker();
  const drawnBoxes = () => page.panes.map((each) => each.element);
  let pointerY: number | undefined;
  onDrag(grip, () => {
    // Let go without moving, it stays where it is.
    pointerY = undefined;
    select(pane);
    return true;
  }, (event) => {
    pointerY = event.clientY;
    marker.markSoon(drawnBoxes, pointerY);
  }, (commit) => {
    marker.clear();
    if (!commit || pointerY === undefined) return;
    page.layout.order = moveTo(openOrder(page), pane.index, marker.rowUnder(drawnBoxes(), pointerY));
    commitLayout(page, changed);
  });

  const edge = document.createElement('div');
  edge.className = 'pane-resize';
  pane.element.append(edge);
  // edge-drag.ts decides what a move or an Escape writes, and when the drag no longer holds.
  let drag: EdgeDrag | undefined;
  onDrag(edge, (event) => {
    const order = openOrder(page);
    const below = page.panes.find((each) => each.index === openBelow(order, foldedOn(page), pane.index));
    if (!below) return false;
    select(pane);
    const pairHeight = pane.element.getBoundingClientRect().height + below.element.getBoundingClientRect().height;
    drag = startEdgeDrag(page.layout, pane.index, below.index, event.clientY, pairHeight, drawnScale(page.layout, order, foldedOn(page)));
    return true;
  }, (event) => {
    if (!drag) return;
    const weights = edgeDragWeights(drag, page.layout, event.clientY, drawnScale(page.layout, openOrder(page), foldedOn(page)));
    if (!weights) return;
    page.layout.weights = weights;
    drawArrangement(page);
  }, (commit) => {
    const restored = !commit && drag ? cancelledEdgeDrag(drag, page.layout) : undefined;
    if (restored) page.layout.weights = restored;
    drag = undefined;
    // Saved either way: a redraw mid-drag may have saved the half-dragged weights.
    commitLayout(page, changed);
  });
}

// The grow and shrink keys: main's column wider or narrower, or a worker taller or shorter against the
// worker resizePartner names.
export function resizeFocused(page: Page, step: 1 | -1, changed: () => void): void {
  const next = resizeLayout(page.layout, openOrder(page), foldedOn(page), page.focused, step);
  if (!next) return;
  page.layout = next;
  commitLayout(page, changed);
}

// The move keys: the worker you are in one place up or down the list, kept in sight.
export function reorderFocused(page: Page, step: 1 | -1, changed: () => void): void {
  const pane = page.panes.find((each) => each.index === page.focused);
  if (!pane) return;
  page.layout.order = stepOrder(openOrder(page), pane.index, step);
  commitLayout(page, changed);
  pane.element.scrollIntoView({ block: 'nearest' });
}
