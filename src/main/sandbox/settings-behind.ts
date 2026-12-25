import { access, constants, opendir } from 'node:fs/promises';
import path from 'node:path';
import { followed, realPlace } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { CLOSED_FOLDER, readFiles, type HookFile, type HookFiles } from './hook-files';
import { statsOf } from './ordinary-file';

// What an agent reads behind a settings link that a commit replaced, each link followed to its end wherever
// that is. Only the names its recipe has are looked for, so that a link to the project's top folder, or to
// one with a great many files, costs a few reads and does not tell of ordinary work.

// Of one folder the agent reads, with what is under it: a link in it can lead to the whole disk.
export const MOST_ENTRIES = 1000;

// `places`: all that was looked at, also what is not there.
type Listed = { files: { file: string; size: number }[]; closed: string[]; places: Set<string>; links: [string, string][] };

const linkTo = (end: string): HookFile => ({ is: `a link to ${end}` });

// Null when there is more in it than is looked at. Each entry is awaited, as the runner holds every agent.
async function listed(start: string): Promise<Listed | null> {
  const found: Listed = { files: [], closed: [], places: new Set([start]), links: [] };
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
        const end = entry.isSymbolicLink() ? followed(next).place : next;
        if (end !== next) found.links.push([next, end]);
        found.places.add(end);
        if (found.places.size + found.links.length > MOST_ENTRIES) return null;
      }
    } catch {
      // Not one that went just now.
      if (statsOf(place) !== undefined) found.closed.push(place);
    }
  }
  return found;
}

// Of what stands at `link` itself nothing is answered, as a commit has that. Null when nothing leads out of
// it. In the order of `reads`. Each further link counts by itself, as it can be made to lead to a file that
// is read there already, under another name.
export async function readBehind(link: string, reads: string[], top: string): Promise<HookFiles | null> {
  const isOut = (place: string): boolean => !isInside(place, link);
  const nameOf = (place: string): string => (isInside(place, top) ? path.relative(top, place) || top : place);
  const files = new Map<string, number>();
  // A map, as a file can be named `__proto__`.
  const answer = new Map<string, HookFile>();
  let leadsOut = false;
  for (const read of reads) {
    const { place } = followed(read);
    if (place !== path.join(realPlace(link), path.relative(link, read))) answer.set(nameOf(read), linkTo(nameOf(place)));
    const found = await listed(place);
    if (found === null) {
      answer.set(nameOf(place), { is: `a folder with more than ${MOST_ENTRIES} files in it or behind its links, so a change in it is not told`, isClosedFolder: true });
      leadsOut = true;
      continue;
    }
    leadsOut ||= [...found.places].some(isOut);
    for (const [from, end] of found.links) answer.set(nameOf(from), linkTo(nameOf(end)));
    for (const { file, size } of found.files) if (isOut(file)) files.set(file, size);
    for (const folder of found.closed) if (isOut(folder)) answer.set(nameOf(folder), CLOSED_FOLDER);
  }
  if (!leadsOut) return null;
  const read = new Map(await readFiles([...files].map(([file, size]) => ({ file, size })), nameOf, 0));
  for (const name of [...files.keys()].map(nameOf)) {
    const file = read.get(name);
    if (file !== undefined) answer.set(name, file);
  }
  return Object.fromEntries(answer);
}
