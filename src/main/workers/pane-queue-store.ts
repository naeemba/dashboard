import { isRecord } from '../../shared/app/is-record';
import { isFilledText, isFilledTextOrNull } from '../actions/input';
import { columnsBack, queuedWork, type QueueEntry } from './pane-pool';

// The pane pool's queue as the records keep it, written on every change, so an app restart never loses
// work a main was told is queued. Read once at launch.

export type SavedQueue = { next: number; entries: readonly QueueEntry[] };

function entry(stored: unknown): QueueEntry[] {
  if (!isRecord(stored)) return [];
  const { id, dispatcherPath, projectPath, cardId, after, queuedAt } = stored;
  const returnTo = stored.returnTo === undefined ? null : columnsBack(stored.returnTo);
  const queued = queuedWork(stored.work);
  if (!isFilledText(id) || !isFilledText(dispatcherPath) || !isFilledText(projectPath) || !isFilledTextOrNull(cardId) || !isFilledTextOrNull(after) || !isFilledText(queuedAt) || queued === undefined || returnTo === undefined) return [];
  return [{ id, dispatcherPath, projectPath, cardId, after, queuedAt, work: queued, returnTo }];
}

// The saved queue, an entry that does not read left out. None saved is an empty queue, as on a first
// launch.
export function parseQueue(stored: unknown): SavedQueue {
  if (!isRecord(stored)) return { next: 1, entries: [] };
  const next = typeof stored.next === 'number' && Number.isInteger(stored.next) && stored.next >= 1 ? stored.next : 1;
  return { next, entries: Array.isArray(stored.entries) ? stored.entries.flatMap(entry) : [] };
}
