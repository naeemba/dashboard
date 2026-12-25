import { closeSync, constants, fstatSync, mkdirSync, openSync, readdirSync, readFileSync, realpathSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { orMissing } from '../app/missing-file';
import { realPlace } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { HASH } from './door-protocol';

// The objects of a repository an agent writes in, for a git that runs outside the sandbox. Git prints a line it
// cannot use of `shallow` or `objects/info/alternates`, and an agent can make either a link to a key. So git gets
// neither file: what they say is read here, and only what has the right form is passed on.
//
// A folder it borrows from can be anywhere the agent may look. From one hidden from it a push would carry out what it
// cannot read. That is a second bar: a link further in, or one put there after the look, is not seen. The first is
// that a push names each object by its whole hash (transport.ts), and nobody knows one of what is hidden from them.

// The runner waits for these reads, and every agent with it.
const AT_MOST_FOLDERS = 100;
const AT_MOST_LINES = 1000;
const AT_MOST_BYTES = 4 * 1024 * 1024;
const LONGEST_PATH = 4096;

// The lines of a file, or none where it is a link, no plain file or too long. A pipe is not waited for.
function linesOf(file: string): string[] {
  let opened: number;
  try {
    opened = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch {
    return [];
  }
  try {
    const stats = fstatSync(opened);
    return stats.isFile() && stats.size <= AT_MOST_BYTES ? readFileSync(opened, 'utf8').split('\n').filter(Boolean) : [];
  } finally {
    closeSync(opened);
  }
}

// Where a path really is as the system has it, or null where that cannot be told, so nothing is lent there.
function whereIs(place: string): string | null {
  try {
    return realpathSync.native(place);
  } catch {
    return null;
  }
}

// The folder of objects and those it borrows from, as `git clone --shared` leaves them.
function objectFolders(first: string, isHidden: (place: string) => boolean): string[] {
  const start = whereIs(first);
  const found = new Set(start === null || isHidden(start) ? [] : [start]);
  let lines = 0;
  // A set goes on to what is added meanwhile.
  for (const folder of found) {
    for (const line of linesOf(path.join(folder, 'info/alternates'))) {
      lines += 1;
      if (lines > AT_MOST_LINES || found.size === AT_MOST_FOLDERS) return [...found];
      if (line.length > LONGEST_PATH) continue;
      const place = whereIs(path.resolve(folder, line));
      if (place !== null && !isHidden(place) && statSync(place, { throwIfNoEntry: false })?.isDirectory()) found.add(place);
    }
  }
  return [...found];
}

// `opened` are folders the sandbox shows though one above them is hidden, as a project in a hidden `/tmp`.
export function lendObjects(gitFolder: string, folder: string, { hidden, opened }: { hidden: string[]; opened: string[] }): void {
  const real = (one: string): string => whereIs(one) ?? realPlace(one);
  const [closed, open] = [hidden.map(real), opened.map(real)];
  const isOpenedBelow = (place: string, one: string): boolean => open.some((shown) => shown !== one && isInside(shown, one) && isInside(place, shown));
  const isHidden = (place: string): boolean => closed.some((one) => isInside(place, one) && !isOpenedBelow(place, one));
  const lent = objectFolders(path.join(gitFolder, 'objects'), isHidden).map((objects, at) => {
    const copy = path.join(folder, `lent-${at}`);
    mkdirSync(copy);
    // Without `info`, where git would find the list again.
    for (const name of orMissing(() => readdirSync(objects)) ?? []) {
      if (!/^([0-9a-f]{2}|pack)$/.test(name)) continue;
      const place = whereIs(path.join(objects, name));
      if (place !== null && !isHidden(place)) symlinkSync(place, path.join(copy, name));
    }
    return copy;
  });
  writeFileSync(path.join(folder, 'objects/info/alternates'), lent.map((copy) => `${copy}\n`).join(''));
  // The commits of a shallow clone that have no parent here.
  const shallow = linesOf(path.join(gitFolder, 'shallow'));
  if (shallow.length > 0 && shallow.every((line) => HASH.test(line))) writeFileSync(path.join(folder, 'shallow'), shallow.map((line) => `${line}\n`).join(''));
}
