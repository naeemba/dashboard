import { access, constants, opendir } from 'node:fs/promises';
import path from 'node:path';
import { followed } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { CLOSED_FOLDER, readFiles, type HookFiles } from './hook-files';
import { statsOf } from './ordinary-file';

// What an agent reads behind a settings link that a commit replaced, each link followed to its end wherever
// that is. Only the names its recipe has are looked for, so that a link to the project's top folder, or to
// one with a great many files, costs a few reads and does not tell of ordinary work.

// Of one folder the agent reads, with what is under it: a link in it can lead to the whole disk.
export const MOST_ENTRIES = 1000;

// `places`: all that was looked at, also what is not there.
type Listed = { files: { file: string; size: number }[]; closed: string[]; places: Set<string> };

// Null when there is more in it than is looked at. Each entry is awaited, as the runner holds every agent.
async function listed(read: string): Promise<Listed | null> {
  const found: Listed = { files: [], closed: [], places: new Set([followed(read).place]) };
  // Also those added on the way.
  for (const place of found.places) {
    const stats = statsOf(place);
    if (stats === undefined) continue;
    if (stats !== null && !stats.isDirectory()) {
      found.files.push({ file: place, size: stats.size });
      continue;
    }
    try {
      await access(place, constants.R_OK | constants.X_OK);
      for await (const entry of await opendir(place)) {
        const next = path.join(place, entry.name);
        found.places.add(entry.isSymbolicLink() ? followed(next).place : next);
        if (found.places.size > MOST_ENTRIES) return null;
      }
    } catch {
      // Not one that went just now.
      if (statsOf(place) !== undefined) found.closed.push(place);
    }
  }
  return found;
}

// Of what stands at `link` itself nothing is answered, as a commit has that. Null when nothing leads out of
// it. In the order of `reads`.
export async function readBehind(link: string, reads: string[], top: string): Promise<HookFiles | null> {
  const isOut = (place: string): boolean => !isInside(place, link);
  const nameOf = (place: string): string => (isInside(place, top) ? path.relative(top, place) || top : place);
  const files = new Map<string, number>();
  const answer: HookFiles = {};
  let leadsOut = false;
  for (const read of reads) {
    const found = await listed(read);
    if (found === null) {
      answer[nameOf(followed(read).place)] = { is: `a folder with more than ${MOST_ENTRIES} files in it or behind its links, so a change in it is not told`, isClosedFolder: true };
      leadsOut = true;
      continue;
    }
    leadsOut ||= [...found.places].some(isOut);
    for (const { file, size } of found.files) if (isOut(file)) files.set(file, size);
    for (const folder of found.closed) if (isOut(folder)) answer[nameOf(folder)] = CLOSED_FOLDER;
  }
  if (!leadsOut) return null;
  const read = Object.fromEntries(await readFiles([...files].map(([file, size]) => ({ file, size })), nameOf, 0));
  for (const name of [...files.keys()].map(nameOf)) if (Object.hasOwn(read, name)) answer[name] = read[name];
  return answer;
}
