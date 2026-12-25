import type { EdgeSize } from './edge-size';
import { onDrag } from './pointer-drag';

// An edge dragged to resize what it is on, and the step its keys take: the size drawn, as a CSS
// variable on the root, kept in the window's storage, and whatever sits in it measured again at each
// new size. Every number is edge-size.ts's; this measures and draws.
export type ResizeEdge = {
  // Given the handle, an element of class `className`, which its CSS places.
  parent: HTMLElement;
  className: string;
  size: EdgeSize;
  // The key the size is kept under, and the CSS variable it is drawn by.
  storageKey: string;
  property: string;
  // The room its share is of, the size drawn now, and the size a pointer held here asks for.
  room(): number;
  drawn(): number;
  sizeAt(pointer: PointerEvent): number;
  resized(): void;
};

// Returns the keys' step, larger or smaller.
export function addResizeEdge(edge: ResizeEdge): (step: 1 | -1) => void {
  let size = edge.size.kept(localStorage.getItem(edge.storageKey));
  const draw = (next: number): void => {
    size = next;
    document.documentElement.style.setProperty(edge.property, edge.size.style(size));
  };
  // Measured at most once a frame: a drag moves the pointer faster than the panes need telling.
  let fitting = false;
  const redraw = (next: number): void => {
    if (next === size) return;
    draw(next);
    if (fitting) return;
    fitting = true;
    requestAnimationFrame(() => {
      fitting = false;
      edge.resized();
    });
  };
  const keep = (): void => localStorage.setItem(edge.storageKey, String(size));
  draw(size);

  const handle = document.createElement('div');
  handle.className = edge.className;
  edge.parent.append(handle);
  let before = size;
  onDrag(handle, () => {
    before = size;
    return true;
  }, (pointer) => redraw(edge.size.held(edge.sizeAt(pointer), edge.room())), (commit) => {
    if (commit) keep();
    else redraw(before);
  });

  // From the size drawn, which a smaller window may hold under the one kept.
  return (step) => {
    redraw(edge.size.stepped(size, edge.drawn(), step, edge.room()));
    keep();
  };
}
