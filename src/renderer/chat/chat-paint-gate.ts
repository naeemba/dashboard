// Whether a Claude screen paints a change now or once it is back on screen. A screen under a hidden
// page or view is drawn by nobody, yet a streaming reply repaints its markdown every frame: another
// project's worker answering would take the renderer from the screen you are typing in. The change is
// owed instead and painted the moment the screen comes back.
export type PaintGate = {
  // A change to paint: scheduled now on screen, owed off it.
  request(): void;
  // The screen may be back: what it owes is scheduled.
  back(): void;
};

export function createPaintGate(ports: { onScreen(): boolean; schedule(): void }): PaintGate {
  let owed = false;
  return {
    request() {
      if (ports.onScreen()) ports.schedule();
      else owed = true;
    },
    back() {
      if (!owed || !ports.onScreen()) return;
      owed = false;
      ports.schedule();
    },
  };
}
