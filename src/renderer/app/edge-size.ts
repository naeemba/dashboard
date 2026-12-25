// How large something with a dragged edge is drawn, in pixels, and what its edge and its keys make of
// it: the drawer's panel (drawer-decision-12) and the terminal panel (panes-decision-10). Numbers in
// and numbers out; resize-edge.ts measures and draws.
//
// `maxShare` is the most of the room around it that it may take. The share wins over the least where
// the room is too small for both, as the CSS's min() does, so a window made smaller later still leaves
// what is beside it its room.
export type EdgeBounds = { start: number; min: number; step: number; maxShare: number };

export type EdgeSize = {
  // The size kept from the last run, or the start for none or for anything that is not a size.
  kept(stored: string | null): number;
  // `size` held between the least and its share of `room`.
  held(size: number, room: number): number;
  // The size the keys keep: a step from the size drawn now, not the one kept, so a size kept in a larger
  // window does not leave the smaller key doing nothing for its first presses. A step the bounds hold
  // back keeps the size kept, so larger at the share never lowers it. Held back is within a pixel, not
  // equal: the drawn size and the share round apart at a fractional zoom.
  stepped(kept: number, drawn: number, step: 1 | -1, room: number): number;
  // The value the CSS draws: the size, never past the share.
  style(size: number): string;
};

export function edgeSize(bounds: EdgeBounds): EdgeSize {
  const held = (size: number, room: number): number =>
    Math.round(Math.min(Math.max(size, bounds.min), room * bounds.maxShare));
  return {
    held,
    kept(stored) {
      const size = Number(stored);
      return stored === null || !Number.isFinite(size) || size <= 0 ? bounds.start : Math.max(bounds.min, Math.round(size));
    },
    stepped(kept, drawn, step, room) {
      const next = held(drawn + step * bounds.step, room);
      return Math.abs(next - drawn) <= 1 ? kept : next;
    },
    style: (size) => `min(${size}px, ${bounds.maxShare * 100}%)`,
  };
}
