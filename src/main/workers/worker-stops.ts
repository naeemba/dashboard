import type { WorkerState } from '../../shared/app/bridge';
import { isRecord } from '../../shared/app/is-record';
import type { StopWaiting } from '../../shared/workers/worker-roster';
import type { KeptValue } from '../records/state';

// What each worker's hooks last said, until it is at work again: a pane with no entry is at work. Kept in
// the records too, by project and pane number, so a restart does not read a finished worker as at work
// (workers-decision-27).

// `waiting` counts the dashboard jobs the worker waits on and `left` does not: a restart counts those
// again. `byUser` is whether the turn was one the person typed (prompt-source.ts), which main is told
// nothing of and `pane landed` closes no pane on.
export type WorkerStop = { state: WorkerState; waiting?: StopWaiting; left?: StopWaiting; since: number; byUser: boolean };

// Of a worker at work, `running`, only whose turn it is and since when: one the restart cuts off is still
// the person's, for `pane landed` to leave open.
type SavedStop = { projectPath: string; index: number } & Pick<WorkerStop, 'state' | 'left' | 'since' | 'byUser'>;

export type WorkerStops = {
  get(id: string): WorkerStop | undefined;
  has(id: string): boolean;
  set(id: string, stop: WorkerStop): void;
  // The worker is at work, on a turn the person typed or not.
  began(id: string, byUser: boolean): void;
  delete(id: string): void;
  // What the run before this one saved of the project's panes, by number, once: a number may be another
  // worker's from here on.
  takeSaved(projectPath: string): ReadonlyMap<number, SavedStop>;
};

const isCount = (value: unknown): boolean => typeof value === 'number' && value >= 0;
const isTextsOrUndefined = (value: unknown): boolean => value === undefined || (Array.isArray(value) && value.every((each) => typeof each === 'string'));
const isWaitingOrUndefined = (value: unknown): boolean => value === undefined || (isRecord(value) && isCount(value.background) && isCount(value.scheduled)
  && isTextsOrUndefined(value.tasks) && isTextsOrUndefined(value.workflows) && (value.shells === undefined || isCount(value.shells)));

const isSavedStop = (value: unknown): value is SavedStop => isRecord(value) && typeof value.projectPath === 'string' && typeof value.index === 'number'
  && (value.state === 'done' || value.state === 'blocked' || value.state === 'running') && typeof value.byUser === 'boolean' && typeof value.since === 'number' && isWaitingOrUndefined(value.left);

// `paneAt` is the project and number of a pane, or undefined once its project is closed.
export function workerStops(kept: KeptValue, paneAt: (id: string) => { projectPath: string; index: number } | undefined): WorkerStops {
  // A worker at work is in here as `running`, which nobody outside is told as a stop.
  const stops = new Map<string, WorkerStop>();
  const stopOf = (id: string): WorkerStop | undefined => {
    const said = stops.get(id);
    return said?.state === 'running' ? undefined : said;
  };
  const read = kept.read();
  // From the run before this one, until their project opens.
  let saved = Array.isArray(read) ? read.filter(isSavedStop) : [];

  function save(): void {
    const now = [...stops].flatMap(([id, { state, left, since, byUser }]) => {
      const pane = paneAt(id);
      return pane === undefined ? [] : [{ ...pane, state, left, since, byUser }];
    });
    kept.write([...now, ...saved]);
  }

  return {
    get: stopOf,
    has: (id) => stopOf(id) !== undefined,
    set(id, stop) {
      stops.set(id, stop);
      save();
    },
    // Asked on every tool call a worker makes, so one already at work on the same turn touches no disk.
    began(id, byUser) {
      const said = stops.get(id);
      if (said?.state === 'running' && said.byUser === byUser) return;
      stops.set(id, { state: 'running', since: Date.now(), byUser });
      save();
    },
    delete(id) {
      if (stops.delete(id)) save();
    },
    takeSaved(projectPath) {
      const taken = saved.filter((each) => each.projectPath === projectPath);
      if (taken.length === 0) return new Map();
      saved = saved.filter((each) => each.projectPath !== projectPath);
      save();
      return new Map(taken.map((each) => [each.index, each]));
    },
  };
}
