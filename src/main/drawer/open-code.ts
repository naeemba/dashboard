import { statSync } from 'node:fs';
import path from 'node:path';
import type { Refused } from '../../shared/app/bridge';
import { LOCAL_SCREEN } from '../../shared/remote-host/screens';
import { programOnPath } from '../app/node-on-path';

// VS Code, by its `code` command on the login shell's PATH. Its window opens on the
// host's desk, so only the host's own window is offered one, as with the folder dialog.
// ponytail: `code.cmd`, all Windows has, is no program execFile can run, so nothing is offered there;
// start it through cmd.exe once somebody on Windows asks.

export const NO_CODE: Refused = { refused: 'VS Code\'s code command is not on the login shell\'s PATH here: in VS Code, run "Install \'code\' command in PATH"' };

const NOT_THIS_SCREEN: Refused = { refused: 'VS Code would open on the other machine\'s screen, not in this window' };

// Why VS Code cannot be opened from this screen, or null when it can.
export function codeRefusal(screen: string, searchPath: string): Refused | null {
  if (screen !== LOCAL_SCREEN) return NOT_THIS_SCREEN;
  return programOnPath(searchPath, 'code') === undefined ? NO_CODE : null;
}

const isFolder = (file: string): boolean | undefined => statSync(file, { throwIfNoEntry: false })?.isDirectory();

// The folder in a window of its own, or brought forward when it has one, with the file at its line when
// one is named and still there: a deleted file would open as a new, empty one. A folder named is opened itself.
// `folder` is undefined for a path that is gone.
export function codeArguments(root: string, name: string | null, line: number | null, folder: (file: string) => boolean | undefined = isFolder): string[] {
  const file = name === null ? null : path.join(root, name);
  const kind = file === null ? undefined : folder(file);
  if (file === null || kind === undefined) return [root];
  return kind ? [file] : [root, '--goto', line === null ? file : `${file}:${line}`];
}
