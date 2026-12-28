import { splitAt, standsBesideMain } from '../../shared/panes/page-sides';
import { commitLayout, drawArrangement } from '../panes/pane-arrangement-view';
import type { Page } from './page';
import { onDrag } from './pointer-drag';

// The two sides of a page drawn (app-decision-4): one frame holding main, the line between the two, and the
// views, of which one shows. page-sides.ts decides; this draws, and hears the drag.
export type PageSides = { frame: HTMLElement; main: HTMLElement; line: HTMLElement };

// Main's card, `card` its insides, onto the page with the line and the views beside it.
export function addSides(page: Page, card: readonly HTMLElement[], views: readonly HTMLElement[], changed: () => void): PageSides {
  const [frame, main, line] = ['sides', 'main-chat', 'pane-split'].map((className) => {
    const element = document.createElement('div');
    element.className = className;
    return element;
  });
  main.append(...card);
  frame.append(main, line, ...views);
  // Only the manager has views of its own outside the frame. First, so the one showing is drawn over it.
  page.element.insertBefore(frame, page.element.querySelector(':scope > .view'));
  page.sides = { frame, main, line };
  showSides(page);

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
  return page.sides;
}

// Main and the line, on screen with the views main stands beside.
export function showSides(page: Page): void {
  if (!page.sides) return;
  page.sides.main.hidden = page.sides.line.hidden = !standsBesideMain(page.mode);
}
