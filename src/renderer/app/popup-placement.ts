// Where a popup opened from something low on the screen sits: just above it, lined up with whichever
// edge of it faces the middle of the window. One opened from the left of the Claude screen's foot, the
// workers count, grows rightwards from its left edge; one opened from the right, the context meter,
// grows leftwards from its right edge. A popup wider than the room on that side slides back towards
// the middle until it fits, so neither runs off the window. In pixels, from the window's edges.
export type Placement = { bottom: number; left: number | null; right: number | null; maxHeight: number };

export const POPUP_GAP = 6;

export function placeAbove(anchor: { left: number; right: number; top: number }, window: { width: number; height: number }, width: number): Placement {
  const bottom = window.height - anchor.top + POPUP_GAP;
  const maxHeight = Math.max(0, anchor.top - 2 * POPUP_GAP);
  const onRight = anchor.left + anchor.right > window.width;
  const inside = (edge: number) => Math.max(POPUP_GAP, Math.min(edge, window.width - width - POPUP_GAP));
  return onRight
    ? { bottom, left: null, right: inside(window.width - anchor.right), maxHeight }
    : { bottom, left: inside(anchor.left), right: null, maxHeight };
}
