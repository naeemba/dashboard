import type { FileUsage } from '../../shared/usage/usage';
import { isRecord } from '../../shared/app/is-record';
import { parsedJson } from '../app/parsed-json';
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
// log is read, which is what a launch did before there were saved counts. A row that is not a log's
// counts is left out, so that log alone is read again: one taken as it is would fail every sweep.
export function loadCounts(saved: SavedCounts): Map<string, FileUsage> {
  const counts = new Map(saved);
  if (counts.get(VERSION_ROW) !== COUNTS_VERSION) return new Map();
  counts.delete(VERSION_ROW);
  return new Map([...counts].flatMap(([log, text]): [string, FileUsage][] => {
    const usage = parsedJson(text);
    return isFileUsage(usage) ? [[log, usage]] : [];
  }));
}

const isCacheUse = (value: unknown): boolean => value === undefined || value === null || (isRecord(value) && typeof value.at === 'number');

function isFileUsage(value: unknown): value is FileUsage {
  return isRecord(value) && typeof value.size === 'number' && typeof value.allTime === 'number'
    && typeof value.directory === 'string' && typeof value.session === 'string' && isCacheUse(value.cache)
    && Array.isArray(value.samples) && value.samples.every((sample) => isRecord(sample) && typeof sample.at === 'number' && typeof sample.tokens === 'number');
}

export type CountsChange = { changed: SavedCounts; gone: string[] };

// A log's counts moved when this did. Not the text, which is megabytes: counts move only with the log,
// but for the samples that fall out of the windows as days pass.
const markOf = ({ size, modified, samples }: FileUsage): string => `${size} ${modified} ${samples.length}`;

// What to write of the counts now: the logs whose counts are not as last saved, and the saved ones
// whose log is gone. Null when that is nothing, which is every save of an app left open with no session
// running. `lastRun` is `saved` as loadCounts read it.
export function countsChange(saved: SavedCounts, lastRun: ReadonlyMap<string, FileUsage>): (known: ReadonlyMap<string, FileUsage>) => CountsChange | null {
  // Every row there, a different version's included, so those go with the first save.
  let marks = new Map(saved.filter(([name]) => name !== VERSION_ROW).map(([name]) => {
    const usage = lastRun.get(name);
    return [name, usage === undefined ? '' : markOf(usage)];
  }));
  return (known) => {
    const next = new Map([...known].map(([log, usage]) => [log, markOf(usage)]));
    const changed: SavedCounts = [...known].filter(([log]) => marks.get(log) !== next.get(log)).map(([log, usage]) => [log, JSON.stringify(usage)]);
    const gone = [...marks.keys()].filter((name) => !known.has(name));
    marks = next;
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

// Whether a save is due after a sweep: the first, then once every SAVE_EVERY_MS. One that is due counts
// as done whether or not it then fails, so a disk that refuses is asked again in ten minutes, not every
// sweep.
export function saveSchedule(): (now: number) => boolean {
  let lastSaved: number | undefined;
  return (now) => {
    if (!isStale(lastSaved, now, SAVE_EVERY_MS)) return false;
    lastSaved = now;
    return true;
  };
}
