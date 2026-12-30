// How often main is asked what it has found, while something on the screen shows it.
const LOOK_AGAIN_MS = 1000;
// How often with another window in front, where each look can start an agent for nobody.
const LOOK_AWAY_MS = 15_000;

// Asks now and until it is stopped, or until it fails. Nothing is said once it is stopped.
export function keepAsking<Answer>({ read, found, failed }: { read(): Promise<Answer>; found(answer: Answer): void; failed(error: unknown): void }): () => void {
  let isWatched = true;
  const ask = (): void => {
    read().then((answer) => { if (isWatched) found(answer); }, (error: unknown) => {
      if (!isWatched) return;
      stop();
      failed(error);
    });
  };
  const stopLooking = keepLooking(ask);
  function stop(): void {
    isWatched = false;
    stopLooking();
  }
  ask();
  return stop;
}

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
