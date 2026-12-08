import type { LoadFailure } from './page-loaded';

// What the last load an action began in each tab (an address opened or gone to) came to, for the
// browser command to answer with: null once loaded, else why it failed. A landing replaced by a newer
// one or forgotten (back, forward and reload begin a load of their own) records nothing when it ends.
export function pageLandings() {
  const landings = new Map<number, Promise<LoadFailure | null>>();
  // Each tab's landing once it has come: none while it is on its way.
  const failures = new Map<number, LoadFailure | null>();
  return {
    land(id: number, load: Promise<LoadFailure | null>): void {
      failures.delete(id);
      const landing: Promise<LoadFailure | null> = load.then((failure) => {
        if (landings.get(id) === landing) failures.set(id, failure);
        return failure;
      });
      landings.set(id, landing);
    },
    forget(id: number): void {
      landings.delete(id);
      failures.delete(id);
    },
    // The tab's landing, settled at once when there is none.
    landing: (id: number): Promise<LoadFailure | null> => landings.get(id) ?? Promise.resolve(null),
    // Why it failed, once it has come: null while it is on its way, or when it loaded.
    failure: (id: number): LoadFailure | null => failures.get(id) ?? null,
  };
}
