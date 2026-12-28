import { isProjectPage } from '../../shared/manager/manager';
import { splitAt, standsBesideMain } from '../../shared/panes/page-sides';
import { commitLayout, drawArrangement } from '../panes/pane-arrangement-view';
import type { Page } from './page';
import { part } from '../parts/part';
import { onDrag } from './pointer-drag';

// The two sides of a page drawn (app-decision-4): one frame holding main, the line between the two, and the
// views, of which one shows. page-sides.ts decides; this draws, and hears the drag.
export type PageSides = { frame: HTMLElement; main: HTMLElement };

export function addSides(page: Page, main: HTMLElement, views: readonly HTMLElement[], changed: () => void): void {
  const line = part('div', 'pane-split');
  const frame = part('div', 'sides', main, line, ...views);
  // Only the manager has views of its own outside the frame. First, so the one showing is drawn over it.
  page.element.insertBefore(frame, page.element.querySelector(':scope > .view'));
  page.sides = { frame, main };
  showSides(page);
  // A press on the empty space between the cards or under them is in no pane, so the keyboard stays where it
  // is: dropped to the body, the letters typed next would be lost with the status bar still naming a pane.
  frame.addEventListener('mousedown', (event) => {
    if ([frame, page.views.terminals, page.workers].some((space) => space === event.target)) event.preventDefault();
  });

  let startSplit = page.layout.split;
  onDrag(line, () => {
    startSplit = page.layout.split;
    return true;
  }, (event) => {
    const { left, width } = frame.getBoundingClientRect();
    // What the changes panel takes of the right side is padding over the frame's own.
    const { paddingLeft, paddingRight } = getComputedStyle(frame);
    page.layout.split = splitAt(event.clientX, left, width - (parseFloat(paddingRight) - parseFloat(paddingLeft)));
    drawArrangement(page);
  }, (commit) => {
    if (!commit) page.layout.split = startSplit;
    // Saved either way: a redraw mid-drag may have saved the half-dragged split.
    commitLayout(page, changed);
  });
}

// The one view the page is on, and main with the views it stands beside; the line goes with it (index.css).
// A collapsed main leaves the views its room by a class of its own, not by being hidden: the manager's is
// hidden behind its other sections, where its workers must keep their size.
// A zoomed main puts the view beside it out of sight rather than under it: the browser's web page is drawn
// over all HTML. The workers stay where they are, under main, and keep their size.
export function showSides(page: Page): void {
  const { sides, mode } = page;
  const isCovered = mode !== 'terminals' && (sides?.frame.classList.contains('main-zoomed') ?? false);
  for (const [name, view] of Object.entries(page.views)) if (view) view.hidden = name !== mode || isCovered;
  if (!sides) return;
  sides.main.hidden = page.isMainCollapsed || !standsBesideMain(mode, isProjectPage(page));
  sides.frame.classList.toggle('main-collapsed', page.isMainCollapsed);
}
