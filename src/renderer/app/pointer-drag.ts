import { isModified } from '../keys/shortcuts';

// A handle dragged with the pointer, shared by the pane edges (pane-arrangement-view.ts) and the
// drawer's edge (drawer-view.ts), so one Escape gives up whichever is held.

// The drag held now, as the call that ends it. One at a time: a second finger on another handle is
// refused.
let held: ((commit: boolean) => void) | undefined;

// Escape gives up a drag held now, and is then the drag's alone. Asked by the app's key handler before
// anything else, since it runs ahead of any listener this file could add: otherwise the same Escape
// would also reach the screen under the pointer, and a Claude screen there would stop its turn.
export function escapeDrag(event: KeyboardEvent): boolean {
  if (!held || event.code !== 'Escape' || isModified(event)) return false;
  held(false);
  return true;
}

// A gesture held by the pointer until it is let go, wherever the pointer goes meanwhile: captured, so
// crossing a terminal or leaving the window does not drop it. Letting go commits it; Escape, a cancelled
// pointer, the window losing focus or the capture lost any other way gives it up. The release is heard
// on the window, so a handle main takes off the page mid-drag still ends it.
export function onDrag(handle: HTMLElement, start: (event: PointerEvent) => boolean, move: (event: PointerEvent) => void, end: (commit: boolean) => void): void {
  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || held || !start(event)) return;
    event.preventDefault();
    event.stopPropagation();
    const { pointerId } = event;
    handle.setPointerCapture(pointerId);
    const drag = new AbortController();
    const { signal } = drag;
    const finish = (commit: boolean) => {
      drag.abort();
      held = undefined;
      end(commit);
    };
    held = finish;
    const ours = (pointer: PointerEvent) => pointer.pointerId === pointerId;
    handle.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', (pointer) => ours(pointer) && finish(true), { signal });
    window.addEventListener('pointercancel', (pointer) => ours(pointer) && finish(false), { signal });
    window.addEventListener('blur', () => finish(false), { signal });
    handle.addEventListener('lostpointercapture', () => finish(false), { signal });
  });
  // The click that follows a press is the drag's, not the folded bar's that would open the pane.
  handle.addEventListener('click', (event) => event.stopPropagation());
}
