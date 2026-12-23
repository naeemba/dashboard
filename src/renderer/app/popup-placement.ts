// Where a popup opened from something on screen sits: just above it, or just below for one opened from
// high up, lined up with whichever edge of it faces the middle of the window. One opened from the left
// of the Claude screen's foot, the workers count, grows rightwards from its left edge; one opened from
// the right, the context meter, grows leftwards from its right edge. A popup wider than the room on
// that side slides back towards the middle until it fits, so neither runs off the window. In pixels,
// from the window's edges.
export type PopupSide = 'above' | 'below';
export type Placement = { top: number | null; bottom: number | null; left: number | null; right: number | null; maxHeight: number };

export const POPUP_GAP = 6;

export function placePopup(
  anchor: { left: number; right: number; top: number; bottom: number },
  window: { width: number; height: number },
  width: number,
  side: PopupSide,
): Placement {
  const inside = (edge: number) => Math.max(POPUP_GAP, Math.min(edge, window.width - width - POPUP_GAP));
  const onRight = anchor.left + anchor.right > window.width;
  const room = side === 'above' ? anchor.top : window.height - anchor.bottom;
  return {
    top: side === 'above' ? null : anchor.bottom + POPUP_GAP,
    bottom: side === 'above' ? window.height - anchor.top + POPUP_GAP : null,
    left: onRight ? null : inside(anchor.left),
    right: onRight ? inside(window.width - anchor.right) : null,
    maxHeight: Math.max(0, room - 2 * POPUP_GAP),
  };
}

// The side of the anchor with more room, for a popup whose anchor may be anywhere in the window.
export function roomierSide(anchor: { top: number; bottom: number }, windowHeight: number): PopupSide {
  return anchor.top > windowHeight - anchor.bottom ? 'above' : 'below';
}
