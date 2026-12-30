import type { Refused } from '../../shared/app/bridge';
import { workerCaps, type Settings } from '../../shared/settings/settings';
import type { Board } from '../../shared/board/board';
import type { PaneQueuePorts, PaneStartInput } from '../actions/pane/queue';
import { readText } from '../app/missing-file';
import { peekBoard } from '../board/board-store';
import { budgetVerdict } from '../command/budget-cli';
import { WEEKLY_USAGE_FILE } from '../usage/weekly-usage-file';
import { processAlive } from '../app/process-alive';
import { recordFriction } from '../friction/friction-log';
import { isSettingOn } from '../../shared/features/features';
import { budgetHold, type CardWork, type QueueEntry } from './pane-pool';
import type { KeptValue } from '../records/state';
import { parseQueue, type SavedQueue } from './pane-queue-store';

// What the pane pool is built on from main: its saved queue, the live settings and the budget reading, the
// boards, and the start of a ship or a review, which card-actions.ts holds. The rest is the session
// command's (session-requests.ts).

export type PoolPorts = Pick<PaneQueuePorts, 'save' | 'cap' | 'budget' | 'board' | 'drainBoard' | 'now' | 'move' | 'gone' | 'alive' | 'friction' | 'status' | 'runHeld' | 'look'> & {
  saved: SavedQueue;
  beginCard(entry: QueueEntry, work: CardWork): Promise<{ output: string } | Refused>;
  // The person typed a prompt into the pane: the answer to a question its run asked.
  personTyped(pane: string): void;
  // The queue changed, or why something in it waits: the cards that wait in it say so.
  queueChanged(): void;
};

// A ship's or a review's start as card-actions.ts asks for it. `askedFrom` is the folder the `board`
// command ran in, whose page's main the start is told to, the manager's included; null for a start no
// command asked for (the screen, the sweeps), which the card's project's main is told.
export type CardStart = Omit<PaneStartInput, 'dispatcherPath'> & { askedFrom: string | null };

// What card-actions.ts gives the pool: a card's start, card.move for a withdrawn card, the review sweep
// told of a review that will not start, and the columns' runs (columns/column-runs.ts).
export type CardPool = Pick<PoolPorts, 'beginCard' | 'move' | 'gone' | 'runHeld' | 'look' | 'personTyped' | 'queueChanged'>;

// The budget the queue is held to and the manager's status line draws: no limit while usage, whose
// setting it is, is turned off.
export const budgetInForce = ({ budget }: Settings): Settings['budget'] => (isSettingOn('budget', null) ? budget : { ...budget, limit: 'none' });

// `changed` is told after every save, for the workers popup to read the queue again. `hearRenames` is told of every
// board read here: a queued start goes by its column's name, and would be dropped as having left a renamed column.
export function poolPorts(kept: KeptValue, userData: string, settings: () => Settings, cards: CardPool, changed: () => void, status: PoolPorts['status'], hearRenames: (projectPath: string, board: Board) => void): PoolPorts {
  const boardOf = (projectPath: string, whole: boolean): Board | null => {
    const board = peekBoard(projectPath, whole);
    if (board !== null) hearRenames(projectPath, board);
    return board;
  };
  return {
    saved: parseQueue(kept.read()),
    save(saved) {
      kept.write(saved);
      changed();
      cards.queueChanged();
    },
    cap: () => workerCaps(settings()),
    budget() {
      const budget = budgetInForce(settings());
      return budgetHold(budget, () => budgetVerdict(() => readText(WEEKLY_USAGE_FILE), budget, Date.now()));
    },
    // Off the disk, not the move log's last read: a `board move` into Ship is written plainly and read
    // back by the watcher later, and the drain right after it would see the card where it was before.
    // ponytail: a board read per project per drain while card entries are queued; keep the move log's copy fresh if that shows.
    board: (projectPath) => boardOf(projectPath, false),
    drainBoard: (projectPath) => boardOf(projectPath, true),
    ...cards,
    now: Date.now,
    alive: processAlive,
    friction: (draft) => { recordFriction(userData, draft); },
    status,
  };
}
