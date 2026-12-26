import { access, constants, opendir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { followed, linkTarget } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { CLOSED_FOLDER, readFiles, type HookFile } from './hook-files';
import { entryOf } from './last-shown';
import { statsOf } from './ordinary-file';

// What an agent reads behind a settings link that a commit replaced, behind the links in a closed settings
// folder (settings-folders.ts), or in the folders below the project's (settings-below.ts), each link followed
// to its end wherever that is. Only the names its recipe has are looked for, so that a link to the project's
// top folder, or to one with a great many files, costs a few reads and does not tell of ordinary work.

// Of one folder the agent reads, with what is under it: a link in it can lead to the whole disk. Each folder
// and link counts, as each is a read.
export const MOST_ENTRIES = 1000;

// `isOut`: where a change is to be told. `isHeld`: what is closed to the agent, so only links count there.
// `targetOf`: where a link leads, for a look at the disk as it was before another agent swapped one.
export type Reach = { isOut: (place: string) => boolean; isHeld: (place: string) => boolean; targetOf: (file: string) => string | null };

type Listed = { files: { file: string; size: number }[]; closed: string[]; links: [string, string][]; leadsOut: boolean; isTooMuch: boolean };

// `foundBy`: which of the `reads` it was found by, as its name does not say which link led to it.
type FileBehind = HookFile & { foundBy: string[] };
export type FilesBehind = Record<string, FileBehind>;
// `order`: the names, with what matters most to the person first, as a notice shows only a few. A record would
// put a file named `1` before the others. `leadsOut` is false where that is not known.
export type LookBehind = { files: FilesBehind; order: string[]; leadsOut: boolean };

const linkTo = (end: string): HookFile => ({ is: `a link to ${end}` });

// Each entry is awaited, as the runner holds every agent.
async function listed(start: string, { isOut, isHeld, targetOf }: Reach): Promise<Listed> {
  const found: Listed = { files: [], closed: [], links: [], leadsOut: isOut(start), isTooMuch: false };
  // All that is looked at, also what is not there, and which of it is not held.
  const places = new Set([start]);
  const open = new Set(isHeld(start) ? [] : [start]);
  // Also those added on the way.
  for (const place of places) {
    const isOpen = open.has(place);
    const stats = statsOf(place);
    if (stats === undefined) continue;
    if (stats !== null && !stats.isDirectory()) {
      if (isOpen) found.files.push({ file: place, size: stats.size });
      continue;
    }
    try {
      if (isOpen) await access(place, constants.R_OK | constants.X_OK);
      // A held one is read to its end, where all at once is much faster.
      for await (const entry of isOpen ? await opendir(place) : await readdir(place, { withFileTypes: true })) {
        const next = path.join(place, entry.name);
        // The person's own can have thousands, and none of them counts.
        if (!isOpen && !entry.isSymbolicLink()) {
          if (!entry.isFile()) places.add(next);
          continue;
        }
        const { place: end, links } = entry.isSymbolicLink() ? followed(next, targetOf) : { place: next, links: [] };
        places.add(end);
        if (!isOpen && [end, ...links].every(isHeld)) continue;
        // A link on the way that leads back in can be made to lead elsewhere.
        const canChange = [end, ...links].some(isOut);
        if (end !== next && canChange) found.links.push([next, end]);
        found.leadsOut ||= canChange;
        if (!isHeld(end)) open.add(end);
        if (open.size + found.links.length > MOST_ENTRIES) return { ...found, isTooMuch: true };
      }
    } catch {
      // Not one that went just now.
      if (isOpen && statsOf(place) !== undefined) found.closed.push(place);
    }
  }
  return found;
}

// Of what stands at `link` itself nothing is answered, as a commit has that. Null when nothing leads out of
// it. Each further link counts by itself, and so does where `link` ends: either can be made to lead to a file
// that is read there already, under another name.
export async function readBehind(
  link: string, reads: string[], top: string, reach: Reach = { isOut: (place) => !isInside(place, link), isHeld: () => false, targetOf: linkTarget },
): Promise<LookBehind | null> {
  const { isOut, targetOf } = reach;
  const nameOf = (place: string): string => (isInside(place, top) ? path.relative(top, place) || top : place);
  const { place: end, links: way } = followed(link, targetOf);
  const files = new Map<string, number>();
  // Maps, as a file can be named `__proto__`.
  const answer = new Map<string, HookFile>();
  const foundBy = new Map<string, string[]>();
  // Also those that are not there, so that one that went keeps its place.
  const named = [nameOf(link)];
  let [leadsOut, isUnsure] = [false, false];
  if (end !== link && [end, ...way].some(isOut)) answer.set(nameOf(link), linkTo(nameOf(end)));
  for (const read of reads) {
    // One that is a file awaits nothing else, and there can be thousands.
    await setImmediate();
    const note = (place: string, file?: HookFile): void => {
      const name = nameOf(place);
      if (file !== undefined) answer.set(name, file);
      foundBy.set(name, [...foundBy.get(name) ?? [], read]);
    };
    const { place, links } = followed(read, targetOf);
    named.push(nameOf(read), nameOf(place));
    if (place !== path.join(end, path.relative(link, read)) && [place, ...links].some(isOut)) note(read, linkTo(nameOf(place)));
    const found = await listed(place, reach);
    leadsOut ||= found.leadsOut || links.some(isOut);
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
