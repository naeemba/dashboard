import type { ChatMeasure } from '../../shared/chat/chat-status';

// The plan's limits as the last Claude screen to measure them read them, for the status bar's meters:
// they are the account's, so the newest reading from any pane is everyone's. A session with none, on an
// API key or whose usage call failed, says nothing about the account and changes nothing here.

// The bar while it has a meter on it, which the usage key opens its popup over.
export const USAGE_BAR_SHOWN = '.usage-bar:not([hidden])';

export type PlanUsage = {
  latest(): ChatMeasure | null;
  measured(measure: ChatMeasure): void;
  // Someone pressed refresh and the read runs.
  setBusy(busy: boolean): void;
  isBusy(): boolean;
  // `changed` on every newer reading and as a refresh starts and ends, until the answer is called.
  watch(changed: () => void): () => void;
};

export function createPlanUsage(): PlanUsage {
  let latest: ChatMeasure | null = null;
  let busy = false;
  const watchers = new Set<() => void>();
  const tell = (): void => { for (const each of watchers) each(); };
  return {
    latest: () => latest,
    measured(measure) {
      if (!measure.fiveHour && !measure.sevenDay) return;
      if (latest && measure.at < latest.at) return;
      latest = measure;
      tell();
    },
    setBusy(now) {
      busy = now;
      tell();
    },
    isBusy: () => busy,
    watch(changed) {
      watchers.add(changed);
      return () => { watchers.delete(changed); };
    },
  };
}

export const planUsage = createPlanUsage();
