import { access, constants, opendir } from 'node:fs/promises';
import path from 'node:path';
import { followed } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { CLOSED_FOLDER, readFiles, type HookFile } from './hook-files';
import { statsOf } from './ordinary-file';

// What an agent reads behind a settings link that a commit replaced, each link followed to its end wherever
// that is. Only the names its recipe has are looked for, so that a link to the project's top folder, or to
// one with a great many files, costs a few reads and does not tell of ordinary work.

// Of one folder the agent reads, with what is under it: a link in it can lead to the whole disk.
export const MOST_ENTRIES = 1000;

type Listed = { files: Map<string, number>; closed: Set<string>; ends: Set<string> };

// Null when there is more in it than is looked at. Each entry is awaited, as the runner holds every agent.
async function listed(file: string): Promise<Listed | null> {
  const found: Listed = { files: new Map(), closed: new Set(), ends: new Set() };
  const seen = new Set<string>();
  // Answers whether there was room for it.
  const list = async (place: string): Promise<boolean> => {
    if (seen.has(place)) return true;
    seen.add(place);
    if (seen.size > MOST_ENTRIES) return false;
    const stats = statsOf(place);
    if (stats === undefined) return true;
    if (stats !== null && !stats.isDirectory()) {
      found.files.set(place, stats.size);
      return true;
    }
    try {
      await access(place, constants.R_OK | constants.X_OK);
      for await (const entry of await opendir(place)) {
        const next = path.join(place, entry.name);
        if (!await (entry.isSymbolicLink() ? follow(next) : list(next))) return false;
      }
    } catch {
      // Not one that went just now.
      if (statsOf(place) !== undefined) found.closed.add(place);
    }
    return true;
  };
  const follow = (name: string): Promise<boolean> => {
    const { place } = followed(name);
    found.ends.add(place);
    return list(place);
  };
  return await follow(file) ? found : null;
}

// Of what stands at `link` itself nothing is answered, as a commit has that. Null when nothing leads out of it.
export async function readBehind(link: string, reads: string[], top: string): Promise<[string, HookFile][] | null> {
  const isOut = (place: string): boolean => !isInside(place, link);
  const nameOf = (place: string): string => (isInside(place, top) ? path.relative(top, place) || top : place);
  const [files, folders] = [new Map<string, number>(), new Map<string, HookFile>()];
  let leadsOut = false;
  for (const read of reads) {
    const found = await listed(read);
    if (found === null) {
      leadsOut = true;
      folders.set(nameOf(followed(read).place), { is: `a folder with more than ${MOST_ENTRIES} files in it or behind its links, so a change in it is not told`, isClosedFolder: true });
      continue;
    }
    leadsOut ||= [...found.ends].some(isOut);
    for (const [file, size] of found.files) if (isOut(file)) files.set(file, size);
    for (const folder of found.closed) if (isOut(folder)) folders.set(nameOf(folder), CLOSED_FOLDER);
  }
  if (!leadsOut) return null;
  const read = await readFiles([...files].map(([file, size]) => ({ file, size })), nameOf, 0);
  // By name, as a folder lists its files in no fixed order.
  return [...folders, ...read].toSorted(([one], [other]) => (one < other ? -1 : 1));
}
