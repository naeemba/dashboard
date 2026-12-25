import { accessSync, closeSync, constants, fstatSync, lstatSync, openSync, readdirSync, readFileSync, realpathSync, type Dirent, type Stats } from 'node:fs';
import { open } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import path from 'node:path';
import { orMissing } from '../app/missing-file';
import { realPlace } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { keyPlaces } from './sandbox-rules';

// Reads files an agent can have put there. Neither a link nor a pipe is opened, also when it took the
// file's place since it was listed: the first could lead to a key, and the second would never answer.
const FLAGS = constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK;

// Of all files one look reads together. The runner holds every agent, so reads are awaited, and an agent
// must not make its own look endless either: a file of terabytes takes no room on the disk.
export const MOST_READ = 256 * 1024 * 1024;
export type ReadLimit = { left: number };
export const readLimit = (): ReadLimit => ({ left: MOST_READ });

const CHUNK = 1024 * 1024;

type Digest = { hash: string; size: number; start: Buffer };

// The hash of an ordinary file, and its first megabyte. Null for anything else, and past the limit.
// `head` is hashed before the content.
export async function digestFile(file: string, limit: ReadLimit, algorithm = 'sha256', head: (size: number) => string = () => ''): Promise<Digest | null> {
  const handle = await open(file, FLAGS);
  try {
    const stats = await handle.stat();
    if (!stats.isFile() || stats.size > limit.left) return null;
    limit.left -= stats.size;
    const hash = createHash(algorithm).update(head(stats.size));
    let start = Buffer.alloc(0);
    // No further than the size it had, or one that grows would be read past the limit.
    for (let at = 0; at < stats.size;) {
      const chunk = Buffer.allocUnsafe(Math.min(CHUNK, stats.size - at));
      const { bytesRead } = await handle.read(chunk, 0, chunk.length, at);
      if (bytesRead === 0) break;
      const read = chunk.subarray(0, bytesRead);
      hash.update(read);
      if (at === 0) start = read;
      at += bytesRead;
    }
    return { hash: hash.digest('hex'), size: stats.size, start };
  } finally {
    await handle.close();
  }
}

// What stands at that path itself, no link followed. Undefined for nothing, and null when nobody can say: an
// agent can close a folder on the way, or make the path too long, and the rest of a look must go on.
export function statsOf(file: string): Stats | undefined | null {
  try {
    return lstatSync(file, { throwIfNoEntry: false });
  } catch (error: unknown) {
    // A file in the place of a folder on the way: nothing can be there.
    return (error as NodeJS.ErrnoException).code === 'ENOTDIR' ? undefined : null;
  }
}

// Nothing for a folder that is gone, and null for one that cannot be listed, or whose entries cannot be
// opened, for whatever reason.
export function readFolder(folder: string): Dirent[] | null {
  try {
    return orMissing(() => {
      accessSync(folder, constants.R_OK | constants.X_OK);
      return readdirSync(folder, { withFileTypes: true });
    }) ?? [];
  } catch {
    return null;
  }
}

function readText(file: string, most: number, isWanted: (stats: Stats) => boolean = () => true): string | null {
  const descriptor = openSync(file, FLAGS);
  try {
    const stats = fstatSync(descriptor);
    return stats.isFile() && stats.size <= most && isWanted(stats) ? readFileSync(descriptor, 'utf8') : null;
  } finally {
    closeSync(descriptor);
  }
}

// The text of a file that holds one path, or null, also for one too large for that.
export const readPointer = (file: string): string | null => readText(file, 16 * 1024);

// True of a home folder or `~/.config` opened as a project, and of a dotfiles folder that `~/.ssh` leads to.
const holdsKeys = (realFolder: string): boolean =>
  keyPlaces(homedir(), process.env as Record<string, string>).some((place) => isInside(realPlace(place), realFolder));

// The text of a file that really is in the folder, or null. A link that stays in the folder is followed, unless
// the folder holds the person's keys: the sandbox hides them, and the link could lead to one. What was opened
// is compared with what stands there, as a folder on the way can become a link between the two.
export function readTextInside(folder: string, file: string, most: number): string | null {
  const [real, realFolder] = [realpathSync(file), realpathSync(folder)];
  if (!isInside(real, realFolder)) return null;
  const isLinked = real !== path.join(realFolder, path.relative(folder, file));
  if (isLinked && holdsKeys(realFolder)) return null;
  return readText(real, most, ({ dev, ino }) => {
    const there = lstatSync(real);
    return realpathSync(real) === real && there.dev === dev && there.ino === ino;
  });
}
