import { edgeSize } from '../app/edge-size';
import { addResizeEdge } from '../app/resize-edge';

// The panel's right edge, dragged, and its wider and narrower keys (drawer-decision-12). One width for
// the whole app, as open or closed is (drawer-decision-4). The panel never takes more than half the
// page, the rail beside it (drawer-decision-13), nor less than the least.
//
// The width is the panel's, the rail beside it never resized (drawer-decision-13). It is set on the
// root, read by the drawer and by every page after it in #pages, so the CSS's share resolves against
// #pages wherever it is used. The edge lies inside the panel's own box: past it, the browser's web
// page is a native view over the HTML and would take the pointer.
export function addDrawerEdge(drawer: HTMLElement, panel: HTMLElement, resized: () => void): (step: 1 | -1) => void {
  return addResizeEdge({
    parent: panel, className: 'drawer-edge', storageKey: 'drawer-width', property: '--drawer-width', resized,
    size: edgeSize({ start: 380, min: 240, step: 40, maxShare: 0.5 }),
    room: () => drawer.parentElement?.clientWidth ?? window.innerWidth,
    drawn: () => panel.clientWidth,
    sizeAt: (pointer) => pointer.clientX - panel.getBoundingClientRect().left,
  });
}
