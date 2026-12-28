import { statSync } from 'node:fs';
import path from 'node:path';
import type { Refused } from '../../shared/app/bridge';
import { LOCAL_SCREEN } from '../../shared/remote-host/screens';
import { programOnPath } from '../app/node-on-path';
import { realPath } from '../app/real-path';
import { isInside } from '../panes/shell-directory';

// VS Code, by its `code` command on the login shell's PATH. Its window opens on the
// host's desk, so only the host's own window is offered one, as with the folder dialog.
// ponytail: `code.cmd`, all Windows has, is no program execFile can run, so nothing is offered there;
// start it through cmd.exe once somebody on Windows asks.

export const NO_CODE: Refused = { refused: 'VS Code\'s code command is not on the login shell\'s PATH here: in VS Code, run "Install \'code\' command in PATH"' };

const NOT_THIS_SCREEN: Refused = { refused: 'VS Code would open on the other machine\'s screen, not in this window' };

const NOT_ON_WINDOWS: Refused = { refused: 'VS Code cannot be opened from here on Windows yet' };

// Why VS Code cannot be opened from this screen, or null when it can.
export function codeRefusal(screen: string, searchPath: string, platform: string = process.platform): Refused | null {
  if (screen !== LOCAL_SCREEN) return NOT_THIS_SCREEN;
  // Its bin folder has a shell script named `code` too, found on the PATH and not runnable.
  if (platform === 'win32') return NOT_ON_WINDOWS;
  return programOnPath(searchPath, 'code') === undefined ? NO_CODE : null;
}

// Undefined for a path that is gone, or is a pipe, a socket or a device: no editor opens one.
export function isFolder(file: string): boolean | undefined {
  const found = statSync(file, { throwIfNoEntry: false });
  return found?.isDirectory() || found?.isFile() ? found.isDirectory() : undefined;
}

// The folder in a window of its own, or brought forward when it has one, with the file at its line when
// one is named and still there: a deleted file would open as a new, empty one. A folder named is opened itself.
export function codeArguments(root: string, name: string | null, line: number | null, folderCheck = isFolder): string[] {
  const file = name === null ? null : path.join(root, name);
  const isNamedFolder = file === null ? undefined : folderCheck(file);
  if (file === null || isNamedFolder === undefined) return [root];
  return isNamedFolder ? [file] : [root, '--goto', line === null ? file : `${file}:${line}`];
}

// The folder VS Code opens beside a file, and the file's name in it: the innermost of the project's checkout
// and worktrees that holds it, so a worktree's file comes up in the worktree's window, else the file's own.
// Told by real paths, since a shell names its folder by one and a project may be a link; answered as spelt.
// A link in the project is a file of the project wherever it leads, unless it leads to one of the folders.
export function codeRoot(folders: readonly string[], file: string, real: (path: string) => string = realPath): { root: string; name: string } {
  const target = real(file);
  const named = path.join(real(path.dirname(file)), path.basename(file));
  const checkouts = folders.map((folder) => ({ folder, real: real(folder) }));
  const itself = checkouts.find((each) => each.real === target);
  if (itself !== undefined) return { root: itself.folder, name: '' };
  const [holding] = checkouts.filter((each) => isInside(named, each.real)).sort((one, other) => other.real.length - one.real.length);
  if (holding !== undefined) return { root: holding.folder, name: path.relative(holding.real, named) };
  // As spelt only once no folder really holds it: a link on the way that leads into a worktree is the worktree's.
  for (let folder = path.dirname(file); ; folder = path.dirname(folder)) {
    const place = real(folder);
    const above = checkouts.find((each) => each.real === place);
    if (above !== undefined) return { root: above.folder, name: path.relative(folder, file) };
    if (folder === path.dirname(folder)) return { root: path.dirname(file), name: path.basename(file) };
  }
}
