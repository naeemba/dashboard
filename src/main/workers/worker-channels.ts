import type { OpenProjects } from '../../shared/app/bridge';
import type { NewPane } from '../../shared/panes/pane-kind';
import type { Channels } from '../app/channels';
import { terminalId } from '../../shared/panes/terminals';
import type { PaneActions } from '../actions/pane/pane-actions';
import { isRefused, registerActions } from '../actions/action';
import { whileOn } from '../../shared/features/features';
import type { sessionRequests } from './session-requests';
import { STALL_SWEEP_MS, stallRedraws } from './stall';

// The new-pane and close-pane channels: doors of pane.open and pane.close, which decide.
export function registerWorkerChannels(table: Channels, main: Pick<PaneActions, 'open' | 'close' | 'continue'> & {
  openProjects(): OpenProjects;
}): void {
  // The keys and the parts of the button above the worker list: a shell, or a Claude screen or an agent
  // waiting for its first prompt. Whatever pane.open refuses answers null, as
  // the screen has nothing to land on.
  table.handle('pane:add', async (_screen, slot: number, kind: NewPane) => {
    const opened = await main.open.call({ slot, kind });
    return isRefused(opened) ? null : { index: opened.index, open: main.openProjects() };
  });
  registerActions(table, [main.continue]);
  // The close key and a worker's close button. The screen only closes a pane it shows, so a refusal has
  // nobody to tell.
  table.handle('pane:close', async (_screen, slot: number, index: number) => {
    await main.close.call({ id: terminalId(slot, index) });
  });
}

type WorkerReadings = Pick<ReturnType<typeof sessionRequests>, 'tellStalls' | 'workers' | 'limits' | 'queued' | 'unqueue' | 'pool'>;

// What the screens read of the workers and the queue, and the sweep that has the workers popup drawn again.
export function registerWorkerReadings(table: Channels, workers: WorkerReadings, redraw: () => void): void {
  // The stall sweep, which also redraws the workers popup when stallRedraws says (stall.ts).
  const redraws = stallRedraws();
  setInterval(whileOn('stalls', () => { if (redraws(workers.tellStalls())) redraw(); }), STALL_SWEEP_MS).unref();
  // The workers each main ran, for its status line and workers popup (worker-roster.ts).
  table.handle('workers:read', () => workers.workers());
  table.handle('pane:limits', () => workers.limits());
  table.handle('workers:queue', () => workers.queued());
  table.handle('workers:unqueue', (_screen, slot: number, queueId: string) => workers.unqueue(slot, queueId));
  // The manager's queues screen withdraws any project's start as you (pane.unqueue's source 'user').
  registerActions(table, [workers.pool.unqueue]);
}
