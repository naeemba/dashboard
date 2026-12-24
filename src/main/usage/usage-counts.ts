import type { FileUsage } from '../../shared/usage/usage';
import { isRecord } from '../../shared/app/is-record';
import { isStale } from '../../shared/app/stale';

// Each log's counts, saved so a launch reads only the logs written since the last run rather than every
// one there has ever been: 4.5 GB and 14 to 18 CPU-seconds on one machine. Which saved count a launch
// may take is sweepUsage's (usage-store.ts); what is here is the rows they are saved as, a log's path
// and its counts as text.
//
// Made and read on the sweep's own thread (usage-worker.ts). Main only carries them to and from the
// records, which one connection holds, as text: several megabytes of JSON would hold its thread.

export type SavedCounts = [log: string, counts: string][];

// The row that says how the others were counted. No log has the name: a log's is a whole path.
const VERSION_ROW = 'version';
// Counts saved by a version that counted differently are not this one's: their logs are read again.
const COUNTS_VERSION = '1';

// How often the counts are written while the app runs. Whatever was counted since the last write is
// read again whole on the next launch, which is a few logs, not a loss.
export const SAVE_EVERY_MS = 10 * 60_000;

// What the last run counted, or nothing: a first launch and counts from another version both mean every
// log is read, which is what a launch did before there were saved counts.
export function loadCounts(saved: SavedCounts): Map<string, FileUsage> {
  const counts = new Map(saved);
  if (counts.get(VERSION_ROW) !== COUNTS_VERSION) return new Map();
  counts.delete(VERSION_ROW);
  return new Map([...counts].map(([log, text]) => [log, JSON.parse(text) as FileUsage]));
}

export type CountsChange = { changed: SavedCounts; gone: string[] };

// What to write of the counts now: the logs whose counts are not as last saved, and the saved ones
// whose log is gone. Null when that is nothing, which is every save of an app left open with no session
// running.
export function countsChange(saved: SavedCounts): (known: ReadonlyMap<string, FileUsage>) => CountsChange | null {
  // Not the text, which is megabytes: counts move only with the log, but for the samples that fall out
  // of the windows as days pass.
  const mark = ({ size, modified, samples }: FileUsage) => `${size} ${modified} ${samples.length}`;
  let marks = new Map([...loadCounts(saved)].map(([log, usage]) => [log, mark(usage)]));
  // Every row there, a different version's included, so those go with the first save.
  let rows = saved.map(([name]) => name);
  return (known) => {
    const next = new Map([...known].map(([log, usage]) => [log, mark(usage)]));
    const changed: SavedCounts = [...known].filter(([log]) => marks.get(log) !== next.get(log)).map(([log, usage]) => [log, JSON.stringify(usage)]);
    const gone = [...rows].filter((name) => name !== VERSION_ROW && !known.has(name));
    marks = next;
    rows = [...known.keys()];
    if (changed.length > 0) changed.push([VERSION_ROW, COUNTS_VERSION]);
    return changed.length === 0 && gone.length === 0 ? null : { changed, gone };
  };
}

// usage-counts.json, the file 2.x saved them in, as rows; null when it is not that file.
export function countsRows(stored: unknown): Record<string, unknown> | null {
  if (!isRecord(stored) || !Array.isArray(stored.files) || typeof stored.version !== 'number') return null;
  const files = (stored.files as [string, unknown][]).filter(([, usage]) => isRecord(usage));
  return { ...Object.fromEntries(files), [VERSION_ROW]: stored.version };
}

// When the thread loads and saves: loaded for the first sweep that succeeds and never again, saved
// after that sweep and then once every SAVE_EVERY_MS. A save that is due counts as done whether or not
// it then fails, so a disk that refuses is asked again in ten minutes, not every sweep.
export function countsSchedule(): { toLoad(): boolean; swept(): void; dueToSave(now: number): boolean } {
  let swept = false;
  let lastSaved: number | undefined;
  return {
    toLoad: () => !swept,
    swept: () => { swept = true; },
    dueToSave(now) {
      if (!isStale(lastSaved, now, SAVE_EVERY_MS)) return false;
      lastSaved = now;
      return true;
    },
  };
}
