export type Point = { x: number; y: number };

// Whether a click that ended at `to` was a drag from `from`, past what a hand moves in a plain click.
export const isDrag = (from: Point, to: Point): boolean => Math.hypot(to.x - from.x, to.y - from.y) > 4;
