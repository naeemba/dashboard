// How wide the drawer's panel is drawn, in pixels, and what its edge and its keys make of it
// (drawer-decision-12). Numbers in and numbers out.
//
// One width for the whole app, as open or closed is (drawer-decision-4), kept in the window's own
// storage across a restart. The panel never takes more than half the page, the rail beside it
// (drawer-decision-13), nor less than the least: the CSS holds the share too, so a window made
// narrower later still leaves the page its room.
export const DRAWER_WIDTH = { start: 380, min: 240, step: 40, maxShare: 0.5 } as const;

export const DRAWER_WIDTH_KEY = 'drawer-width';

// The kept width, or the start for none or for anything that is not a width.
export function keptDrawerWidth(stored: string | null): number {
  const width = Number(stored);
  return stored === null || !Number.isFinite(width) || width <= 0 ? DRAWER_WIDTH.start : Math.max(DRAWER_WIDTH.min, Math.round(width));
}

// `width` held between the least and the page's share, `pageWidth` being #pages's whole width. The share
// wins on a page too narrow for both, as the CSS's min() does.
export function heldDrawerWidth(width: number, pageWidth: number): number {
  return Math.round(Math.min(Math.max(width, DRAWER_WIDTH.min), pageWidth * DRAWER_WIDTH.maxShare));
}

// The width the wider and narrower keys keep: a step from the width drawn now, not the one kept, so a
// width kept on a wider window does not leave the narrower key doing nothing for its first presses. A
// step the bounds hold back keeps the width kept, so wider at the page's share never lowers it. Held
// back is within a pixel, not equal: the drawn width and the page's share round apart at a fractional zoom.
export function steppedDrawerWidth(kept: number, drawn: number, step: 1 | -1, pageWidth: number): number {
  const next = heldDrawerWidth(drawn + step * DRAWER_WIDTH.step, pageWidth);
  return Math.abs(next - drawn) <= 1 ? kept : next;
}

// The value the CSS draws: the width, never past the page's share.
export function drawerWidthStyle(width: number): string {
  return `min(${width}px, ${DRAWER_WIDTH.maxShare * 100}%)`;
}
