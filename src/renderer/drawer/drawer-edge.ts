import { onDrag } from '../app/pointer-drag';
import { DRAWER_WIDTH_KEY, drawerWidthStyle, heldDrawerWidth, keptDrawerWidth, steppedDrawerWidth } from './drawer-width';

// The panel's right edge, dragged, and its wider and narrower keys: the width drawn, kept in the
// window's storage, and the panes measured again at each new width, as a window resize measures them
// (drawer-decision-12). Every number is drawer-width.ts's; this measures and draws.
//
// The width is the panel's, the rail beside it never resized (drawer-decision-13). It is set on the
// root, read by the drawer and by every page after it in #pages, so the CSS's share resolves against
// #pages wherever it is used. The edge lies inside the panel's own box: past it, the browser's web
// page is a native view over the HTML and would take the pointer.
export function addDrawerEdge(drawer: HTMLElement, panel: HTMLElement, resized: () => void): (step: 1 | -1) => void {
  let width = keptDrawerWidth(localStorage.getItem(DRAWER_WIDTH_KEY));
  const pageWidth = (): number => drawer.parentElement?.clientWidth ?? window.innerWidth;
  const draw = (next: number): void => {
    width = next;
    document.documentElement.style.setProperty('--drawer-width', drawerWidthStyle(width));
  };
  // Measured at most once a frame: a drag moves the pointer faster than the panes need telling.
  let fitting = false;
  const redraw = (next: number): void => {
    if (next === width) return;
    draw(next);
    if (fitting) return;
    fitting = true;
    requestAnimationFrame(() => {
      fitting = false;
      resized();
    });
  };
  const keep = (): void => localStorage.setItem(DRAWER_WIDTH_KEY, String(width));
  draw(width);

  const edge = document.createElement('div');
  edge.className = 'drawer-edge';
  panel.append(edge);
  let before = width;
  onDrag(edge, () => {
    before = width;
    return true;
  }, (event) => redraw(heldDrawerWidth(event.clientX - panel.getBoundingClientRect().left, pageWidth())), (commit) => {
    if (commit) keep();
    else redraw(before);
  });

  // From the width drawn, which a narrower window may hold under the one kept.
  return (step) => {
    redraw(steppedDrawerWidth(width, panel.clientWidth, step, pageWidth()));
    keep();
  };
}
