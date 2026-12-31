import { failureText } from '../../shared/errors/failure';
import type { DashboardBridge } from '../../shared/app/bridge';
import { isActionOn } from '../../shared/features/features';
import { actionByName } from '../../shared/keys/actions';
import { matchesBinding } from '../../shared/keys/binding';
import { queuedRows, workerCount, workerRows, workersHeading, withdrawTarget, type DispatchedWorker } from '../../shared/workers/worker-roster';
import type { QueueStanding } from '../../shared/workers/worker-roster';
import { anchoredPopup } from '../app/anchored-popup';
import { FOOT_WORKERS, footAnchor, piece } from './chat-foot-view';
import type { ChatViewOptions } from './chat-view';
import type { UsageSnapshot } from '../../shared/usage/usage';

// Every main's workers and the pane pool's queue, kept current for the screens' status lines
// and the workers popup. What is counted and how the rows read is worker-roster.ts's; this only asks
// main and draws.

// A worker's hooks mark its pane, a claim, a run, a release or a pane closing changes the open list,
// and a terminal worker's agent exiting ends its pane's shell, which main says after it has stopped
// counting the agent; the queue says when it changes; and main's stall sweep says each minute while one
// is stalled and once after, since a stall begins with no hook, and a raised `workers.stallMinutes`
// ends one with none either; and a pane begins or ends its wait on the usage limit with no Stop hook:
// those six events are every change there is.
// One read per change serves every page: each watcher picks out its own slot's.
const watchers = new Set<() => void>();
// Told only when the queue itself is read again, not on every roster mark: followQueue's.
const queueWatchers = new Set<() => void>();
let roster: DispatchedWorker[] = [];
let queue: QueueStanding = { entries: [], held: null, heldBy: null };
// Each pane's last use of the prompt cache, from the usage sweep, for the popup's warm or cold.
let caches: UsageSnapshot['caches'] = {};
let listening = false;

const ofSlot = (slot: number): DispatchedWorker[] => roster.filter((worker) => worker.dispatcher === slot);
// Each with its own reason, else what holds them all, as waitOf answers it.
const queuedOf = (slot: number) => queue.entries.filter((entry) => entry.dispatcher === slot)
  .map((entry) => ({ ...entry, waits: entry.waits ?? queue.held }));

function tellWatchers(): void {
  for (const each of watchers) each();
}

function read(bridge: DashboardBridge): void {
  bridge.workers().then((list) => {
    roster = list;
    tellWatchers();
  }, () => undefined);
}

// Apart from the roster: a hook marks a pane far more often than the queue changes.
function readQueue(bridge: DashboardBridge): void {
  bridge.workerQueue().then((queued) => {
    queue = queued;
    tellWatchers();
    for (const each of queueWatchers) each();
  }, () => undefined);
}

// Follows main's roster, queue and usage from the first ask on, for every page and the manager.
function listen(bridge: DashboardBridge): void {
  if (!listening) {
    listening = true;
    bridge.onPaneMark(() => read(bridge));
    // A page opening or closing also changes which slot an entry's main is on.
    bridge.onProjectsChange(() => { read(bridge); readQueue(bridge); });
    bridge.onWorkerQueueChange(() => readQueue(bridge));
    bridge.onWorkersChange(() => read(bridge));
    bridge.onPaneLimit(() => read(bridge));
    // Only a listed worker's pane: a plain shell or nvim ending changes nothing here.
    bridge.onExit((id) => { if (roster.some((worker) => worker.id === id)) read(bridge); });
    const takeCaches = (usage: UsageSnapshot) => {
      caches = usage.caches;
      tellWatchers();
    };
    bridge.onUsageChange(takeCaches);
    bridge.readUsage().then(takeCaches, () => undefined);
  }
}

function watch(bridge: DashboardBridge, changed: () => void): () => void {
  listen(bridge);
  watchers.add(changed);
  return () => watchers.delete(changed);
}

export type FootWorkers = {
  // Workers and queued starts, empty with neither.
  count(): string;
  // The same for the strip, empty too while the workers feature is off for the project.
  listed(): string;
  open(): void;
};

// The count on a screen's foot and the popup it opens, whichever agent the screen draws: `changed` is
// told on every change, and `stands` are what the popup opens over when the foot is hidden.
export function createFootWorkers(options: ChatViewOptions, foot: HTMLElement, stands: HTMLElement[], changed: () => void, focus: () => void): FootWorkers {
  const { bridge, slot } = options;
  let count = '';
  const isOn = (): boolean => isActionOn(actionByName('claude-workers')!, options.projectPath);
  // The count is drawn only while there is a worker, and the popup opens above it, so with none the
  // key says so instead.
  const open = (): void => {
    const anchor = footAnchor(foot, FOOT_WORKERS, stands);
    if (!anchor) return options.onNotice('No worker of this session is open or queued.');
    void showWorkers(options, anchor).then((landed) => { if (!landed) focus(); });
  };
  // A click does what the popup's key does, and nothing while its feature is off, as the key.
  foot.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest(`.${FOOT_WORKERS}`) && isOn()) open();
  });
  // The callback holds the whole screen, its conversation too, so one closed is let go at the next change.
  // Main answers later than the step that builds a screen and puts it on the page, so a new one is never
  // taken for a closed one.
  const stop = watch(bridge, () => {
    if (!foot.isConnected) return stop();
    count = workerCount(ofSlot(slot), queuedOf(slot).length);
    changed();
  });
  read(bridge);
  readQueue(bridge);
  return { count: () => count, listed: () => (isOn() ? count : ''), open };
}

// `changed` told on every change of the roster, a pane's mark or the usage sweep, which also says where
// each conversation runs: the drawer's session dots read their states afresh on it.
// Any pane's exit too, since a conversation runs in panes the roster does not list.
export function followRoster(bridge: DashboardBridge, changed: () => void): void {
  watch(bridge, changed);
  bridge.onExit(() => changed());
}

// The whole queue with its held line, for the manager's queues screen and status line: the answer
// reads it as main last sent it, and `changed` is told on every read of the queue from now on.
export function followQueue(bridge: DashboardBridge, changed: () => void): () => QueueStanding {
  listen(bridge);
  queueWatchers.add(changed);
  readQueue(bridge);
  return () => queue;
}

// Every main's workers, as main last sent them, for the manager's Needs you (manager.ts's
// managerRows); the first ask starts following them when no page has yet.
export function allWorkers(bridge: DashboardBridge): readonly DispatchedWorker[] {
  if (!listening) read(bridge);
  listen(bridge);
  return roster;
}

// The popup, just above the count: one row per worker, arrows walk them, Enter lands on the pane,
// Escape closes; then the starts this page's main queued, in the order they start, which the withdraw
// key takes out through pane.unqueue. Its rows follow the same reads while it is open, so a worker
// finishing or an entry starting shows without closing it.
async function showWorkers(popup: ChatViewOptions, anchor: HTMLElement): Promise<boolean> {
  const { bridge, slot } = popup;
  const cells = (row: { name: string; detail: string }) => [piece('search-name', row.name), piece('search-detail', row.detail)];
  const id = await anchoredPopup({
    name: 'chat-workers', anchor,
    heading: () => workersHeading(ofSlot(slot), queuedOf(slot).length, popup.withdrawKey()),
    sections: () => {
      const queued = queuedOf(slot);
      return [{
        title: null,
        rows: workerRows(ofSlot(slot), caches, Date.now()).map((row) => ({
          key: row.choice, choice: row.choice, cells: cells(row),
        })),
      }, ...(queued.length === 0 ? [] : [{
        title: 'Queued',
        rows: queuedRows(queued).map((row) => ({ key: row.key, cells: cells(row) })),
      }])];
    },
    rowKey(event, row) {
      if (!matchesBinding(event, popup.withdrawKey())) return false;
      const target = withdrawTarget(queuedOf(slot), row);
      if ('refused' in target) {
        popup.onNotice(target.refused);
        return true;
      }
      bridge.unqueueWorker(slot, target.id).then(
        (answer) => popup.onNotice('refused' in answer ? answer.refused : answer.output),
        (error: unknown) => popup.onNotice(`${target.id} not withdrawn: ${failureText(error)}`),
      );
      return true;
    },
    watch: (changed) => watch(bridge, changed),
  });
  if (id !== undefined) popup.goToPane(id);
  return id !== undefined;
}
