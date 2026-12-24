import { singleFlight } from '../app/single-flight';
import { isTimerOn } from '../../shared/features/features';

// When one source on the manager's foot line reads again. Each has its own timer, so one source's slow
// read never holds the others.
//
// - A refresh while a read is still running does nothing (single-flight.ts).
// - The next scheduled read is counted from when the last one finished, however it started. Refreshed
//   with the key twenty-nine minutes in, a source does not read again a minute later.
export type MarketRefresh = { refresh(): void };

export function createMarketRefresh(
  read: () => Promise<void>, intervalMs: number, onBusy: (busy: boolean) => void,
): MarketRefresh {
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Goes on ticking while the prices are turned off, so they are read again once they are back on.
  const schedule = (): void => {
    timer = setTimeout(() => (isTimerOn('market-prices', null) ? refresh() : schedule()), intervalMs);
  };
  // A failed fetch does not reject: it arrives as an answer the line draws. A rejected read is a
  // broken renderer or a draw that threw, and the source keeps its last answer. Here the busy mark only
  // has to end and the next read be scheduled, or the source would stay dimmed and never read again.
  const refresh = singleFlight(read, (busy) => {
    clearTimeout(timer);
    onBusy(busy);
    if (!busy) schedule();
  });
  return { refresh };
}
