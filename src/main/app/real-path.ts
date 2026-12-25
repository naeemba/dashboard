import { existsSync, realpathSync } from 'node:fs';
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

// The same for a path that may not be there yet: links are followed as far as it exists.
export function realPlace(file: string): string {
  const parent = path.dirname(file);
  return parent === file || existsSync(file) ? realPath(file) : path.join(realPlace(parent), path.basename(file));
}
