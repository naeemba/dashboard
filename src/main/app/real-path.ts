import { readlinkSync, realpathSync } from 'node:fs';
import path from 'node:path';

// Where a path really is, symlinks followed: git prints real paths, and a project opened through a
// symlink is the same project as one named by its other path. One that cannot be resolved — a folder
// gone — is compared as given.
export function realPath(file: string): string {
  try {
    return realpathSync(file);
  } catch {
    return file;
  }
}

function linkTarget(file: string): string | null {
  try {
    return readlinkSync(file);
  } catch {
    return null;
  }
}

// As many as Linux follows before it calls a path a loop.
const MOST_LINKS = 40;

// The same for a path that may not be there yet, a link to nothing followed too, with every link on the
// way: each named by the real folder it is in. A loop is left at the link where it was given up.
export function followed(file: string, links: string[] = []): { place: string; links: string[] } {
  const whole = path.resolve(file);
  const { root } = path.parse(whole);
  const parts = whole.slice(root.length).split(path.sep);
  let place = root;
  for (const [index, part] of parts.entries()) {
    const next = path.join(place, part);
    const target = links.length < MOST_LINKS ? linkTarget(next) : null;
    if (target !== null) return followed(path.resolve(place, target, ...parts.slice(index + 1)), [...links, next]);
    place = next;
  }
  return { place, links };
}

export const realPlace = (file: string): string => followed(file).place;
