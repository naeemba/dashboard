import type { ChatMeasure } from '../../shared/chat/chat-status';
import type { ChatCommand } from '../../shared/keys/actions';

// The plan's limits as the last Claude screen to measure them read them, for the status bar's meters:
// they are the account's, so the newest reading from any pane is everyone's. A session with none, on an
// API key or whose usage call failed, says nothing about the account and changes nothing here.

// The bar while it has a meter on it, which the usage key opens its popup over.
export const USAGE_BAR_SHOWN = '.usage-bar:not([hidden])';

export type PlanUsage = {
  latest(): ChatMeasure | null;
  // A read begins, answering with what takes its measure: one begun before a `forget` changes nothing.
  reading(): (measure: ChatMeasure) => void;
  // The window went to another host, whose account and clock are its own.
  forget(): void;
  // A screen's refresh began, or ended. Several can run at once, one a screen.
  setBusy(busy: boolean): void;
  isBusy(): boolean;
  // `changed` on every newer reading and as a refresh starts and ends, until the answer is called.
  watch(changed: () => void): () => void;
};

export function createPlanUsage(): PlanUsage {
  let latest: ChatMeasure | null = null;
  let refreshes = 0;
  let forgotten = 0;
  const watchers = new Set<() => void>();
  const tell = (): void => { for (const each of watchers) each(); };
  return {
    latest: () => latest,
    reading() {
      const begun = forgotten;
      return (measure) => {
        if (begun !== forgotten || (!measure.fiveHour && !measure.sevenDay)) return;
        if (latest && measure.at < latest.at) return;
        latest = measure;
        tell();
      };
    },
    forget() {
      forgotten += 1;
      latest = null;
      tell();
    },
    setBusy(busy) {
      refreshes += busy ? 1 : -1;
      tell();
    },
    isBusy: () => refreshes > 0,
    watch(changed) {
      watchers.add(changed);
      return () => { watchers.delete(changed); };
    },
  };
}

// The first of `screens` that can measure the account. Another agent's cannot.
export function screenToMeasure<Screen extends { lacks?(): ReadonlySet<ChatCommand> }>(screens: readonly (Screen | null | undefined)[]): Screen | undefined {
  return screens.find((screen) => screen && !screen.lacks?.().has('refresh-usage')) ?? undefined;
}

export const planUsage = createPlanUsage();
