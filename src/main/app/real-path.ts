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

// Where a link points, as it is written. Null for anything that is no link, or is not there.
export function linkTarget(file: string): string | null {
  try {
    return readlinkSync(file);
  } catch {
    return null;
  }
}

// As many as Linux follows before it calls a path a loop.
const MOST_LINKS = 40;

// The same for a path that may not be there yet, a link to nothing followed too, with every link on the
// way: each named by the real folder it is in. A loop is left at the link where it was given up. A link's
// target is walked part by part: its `..` is the parent of where the part before it really is. `targetOf`
// says where a link leads, for a walk past links that are not there now.
export function followed(file: string, targetOf: (file: string) => string | null = linkTarget): { place: string; links: string[] } {
  const whole = path.resolve(file);
  let place = path.parse(whole).root;
  const left = whole.slice(place.length).split(path.sep);
  const links: string[] = [];
  while (left.length > 0) {
    const next = path.join(place, left.shift() ?? '');
    const target = links.length < MOST_LINKS ? targetOf(next) : null;
    if (target === null) {
      place = next;
      continue;
    }
    links.push(next);
    const { root } = path.parse(target);
    place = path.resolve(place, root);
    left.unshift(...target.slice(root.length).split(path.sep));
  }
  return { place, links };
}

export const realPlace = (file: string): string => followed(file).place;
