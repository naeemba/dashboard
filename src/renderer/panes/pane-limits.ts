import type { DashboardBridge } from '../../shared/app/bridge';
import { createNewestRead } from '../app/newest-read';

// `usage limit until 4:40pm` by terminal id, main's included, for each pane waiting out the usage limit
// (usage-limit.ts), as the host on screen last said: a pane rebuilt or a window loaded again keeps it.
export type PaneLimits = {
  of(id: string): string | undefined;
  // Reads them and follows them from here on, `changed` told which panes to draw again.
  follow(bridge: Pick<DashboardBridge, 'onPaneLimit' | 'paneLimits'>, changed: (ids: string[]) => void): void;
  // The window went to another host, whose panes have the same ids. Nothing is told of the ones forgotten:
  // every page is about to be built again.
  hostChanged(): void;
};

export function createPaneLimits(): PaneLimits {
  const states = new Map<string, string>();
  // The host left behind can answer after the change: only the newest read lands.
  const reads = createNewestRead<Record<string, string>, void>();
  let read = (): void => undefined;
  return {
    of: (id) => states.get(id),
    follow(bridge, changed) {
      bridge.onPaneLimit((id, state) => {
        if (state === null) states.delete(id);
        else states.set(id, state);
        changed([id]);
      });
      read = () => {
        reads.run(() => bridge.paneLimits(), (limits) => {
          for (const [id, state] of Object.entries(limits)) states.set(id, state);
          changed(Object.keys(limits));
        }).catch(() => undefined);
      };
      read();
    },
    hostChanged() {
      states.clear();
      read();
    },
  };
}

export const paneLimits = createPaneLimits();
