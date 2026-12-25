import { access, constants, opendir } from 'node:fs/promises';
import path from 'node:path';
import { followed, realPlace } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { CLOSED_FOLDER, readFiles, type HookFile } from './hook-files';
import { entryOf } from './last-shown';
import { statsOf } from './ordinary-file';

// What an agent reads behind a settings link that a commit replaced, each link followed to its end wherever
// that is. Only the names its recipe has are looked for, so that a link to the project's top folder, or to
// one with a great many files, costs a few reads and does not tell of ordinary work.

// Of one folder the agent reads, with what is under it: a link in it can lead to the whole disk. Each folder
// and link counts, as each is a read.
export const MOST_ENTRIES = 1000;

// `places`: all that was looked at, also what is not there.
type Listed = { files: { file: string; size: number }[]; closed: string[]; places: Set<string>; links: [string, string][]; isTooMuch: boolean };

// `foundBy`: which of the `reads` it was found by, as its name does not say which link led to it.
type FileBehind = HookFile & { foundBy: string[] };
export type FilesBehind = Record<string, FileBehind>;
// `order`: the names, with what matters most to the person first, as a notice shows only a few. A record would
// put a file named `1` before the others. `leadsOut` is false where that is not known.
export type LookBehind = { files: FilesBehind; order: string[]; leadsOut: boolean };

const linkTo = (end: string): HookFile => ({ is: `a link to ${end}` });

// Each entry is awaited, as the runner holds every agent.
async function listed(start: string): Promise<Listed> {
  const found: Listed = { files: [], closed: [], places: new Set([start]), links: [], isTooMuch: false };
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
        if (found.places.size + found.links.length > MOST_ENTRIES) return { ...found, isTooMuch: true };
      }
    } catch {
      // Not one that went just now.
      if (statsOf(place) !== undefined) found.closed.push(place);
    }
  }
  return found;
}

// Of what stands at `link` itself nothing is answered, as a commit has that. Null when nothing leads out of
// it. Each further link counts by itself, and so does where `link` ends: either can be made to lead to a file
// that is read there already, under another name.
export async function readBehind(link: string, reads: string[], top: string): Promise<LookBehind | null> {
  const isOut = (place: string): boolean => !isInside(place, link);
  const nameOf = (place: string): string => (isInside(place, top) ? path.relative(top, place) || top : place);
  const end = realPlace(link);
  const files = new Map<string, number>();
  // Maps, as a file can be named `__proto__`.
  const answer = new Map<string, HookFile>();
  const foundBy = new Map<string, string[]>();
  // Also those that are not there, so that one that went keeps its place.
  const named = [nameOf(link)];
  let [leadsOut, isUnsure] = [false, false];
  if (end !== link) answer.set(nameOf(link), linkTo(nameOf(end)));
  for (const read of reads) {
    const note = (place: string, file?: HookFile): void => {
      const name = nameOf(place);
      if (file !== undefined) answer.set(name, file);
      foundBy.set(name, [...foundBy.get(name) ?? [], read]);
    };
    const { place } = followed(read);
    named.push(nameOf(read), nameOf(place));
    if (place !== path.join(end, path.relative(link, read))) note(read, linkTo(nameOf(place)));
    const found = await listed(place);
    leadsOut ||= [...found.places].some(isOut);
    if (found.isTooMuch) {
      note(place, { is: `a folder with too much in it or behind its links to look at, so a change ${isOut(place) ? 'in it' : 'behind a link in it'} is not told`, isClosedFolder: true });
      isUnsure = true;
      continue;
    }
    for (const [from, to] of found.links) note(from, linkTo(nameOf(to)));
    for (const { file, size } of found.files.filter((each) => isOut(each.file))) {
      files.set(file, size);
      note(file);
    }
    for (const folder of found.closed.filter(isOut)) note(folder, CLOSED_FOLDER);
  }
  if (!leadsOut && !isUnsure) return null;
  for (const [name, file] of await readFiles([...files].map(([file, size]) => ({ file, size })), nameOf, 0)) answer.set(name, file);
  return {
    files: Object.fromEntries([...answer].map(([name, file]) => [name, { ...file, foundBy: foundBy.get(name) ?? [] }])),
    order: [...new Set([...named, ...foundBy.keys()])],
    leadsOut,
  };
}

// As `withHidden` (hook-files.ts) has it for hooks, with all that was found by the same one of the `reads` as a
// folder that cannot be looked at: a link in that folder can have led to it, whatever its name. One that another
// of the `reads` still finds stays found by that folder too, or it would count as gone once only the folder has it.
export function withHiddenBehind(before: FilesBehind, now: FilesBehind): FilesBehind {
  const closed = new Set(Object.values(now).filter((file) => file.isClosedFolder).flatMap((file) => file.foundBy));
  const hidden = Object.fromEntries(Object.entries(before)
    .map(([name, file]): [string, FileBehind] => [name, { ...file, foundBy: file.foundBy.filter((read) => closed.has(read)) }])
    .filter(([, file]) => file.foundBy.length > 0));
  const seen = Object.entries(now).map(([name, file]) => [name, { ...file, foundBy: [...new Set([...entryOf(hidden, name)?.foundBy ?? [], ...file.foundBy])] }]);
  return { ...hidden, ...Object.fromEntries(seen) };
}
