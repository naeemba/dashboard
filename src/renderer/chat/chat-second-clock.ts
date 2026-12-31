const TICK_MS = 1000;

// Calls `tick` each second while switched on. A closed screen is drawn no more, so nothing would switch
// its clock off, and a running timer holds the whole conversation in memory: off the page, it ends itself.
export function createSecondClock(element: HTMLElement, tick: () => void): (on: boolean) => void {
  let ticking = 0;
  function run(on: boolean): void {
    if (on && !ticking) {
      ticking = window.setInterval(() => {
        if (element.isConnected) tick();
        else run(false);
      }, TICK_MS);
    }
    if (!on && ticking) {
      window.clearInterval(ticking);
      ticking = 0;
    }
  }
  return run;
}
