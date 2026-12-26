// How often main is asked what it has found, while something on the screen shows it.
const LOOK_AGAIN_MS = 1000;
// How often with another window in front, where each look can start an agent for nobody.
const LOOK_AWAY_MS = 15_000;

// Looks until it is stopped. The first look is the caller's.
export function keepLooking(look: () => void, isWanted: () => boolean = () => true): () => void {
  let lookedAt = Date.now();
  const timer = setInterval(() => {
    if (!isWanted() || (!document.hasFocus() && Date.now() - lookedAt < LOOK_AWAY_MS)) return;
    lookedAt = Date.now();
    look();
  }, LOOK_AGAIN_MS);
  return () => clearInterval(timer);
}
