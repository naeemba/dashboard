import { expect, it, vi } from 'vitest';
import type { DashboardBridge } from '../../shared/app/bridge';
import { nextTurn } from '../../shared/testing/until';
import type { ChatViewOptions } from './chat-view';
import { createFootWorkers } from './chat-workers-view';

it('tells a screen of its workers while its foot is on the page, and never again once it has left', async () => {
  let workersChanged = (): void => undefined;
  const ignored = () => undefined;
  const bridge = {
    workers: async () => [],
    workerQueue: async () => ({ entries: [], held: null, heldBy: null }),
    readUsage: async () => ({ caches: {} }),
    onWorkersChange: (listener: () => void) => { workersChanged = listener; },
    onPaneMark: ignored, onProjectsChange: ignored, onWorkerQueueChange: ignored, onPaneLimit: ignored, onExit: ignored, onUsageChange: ignored,
  };
  // A screen is built before its pane is put on the page.
  const foot = { isConnected: false, addEventListener: ignored };
  const changed = vi.fn();
  const options = { bridge: bridge as unknown as DashboardBridge, slot: 0 } as ChatViewOptions;
  createFootWorkers(options, foot as unknown as HTMLElement, [], changed, ignored);
  foot.isConnected = true;
  await nextTurn();

  changed.mockClear();
  workersChanged();
  await nextTurn();
  expect(changed).toHaveBeenCalledOnce();

  changed.mockClear();
  foot.isConnected = false;
  workersChanged();
  await nextTurn();
  expect(changed).not.toHaveBeenCalled();

  // Back on the page it is still not told: it was let go, not only skipped.
  foot.isConnected = true;
  workersChanged();
  await nextTurn();
  expect(changed).not.toHaveBeenCalled();
});
