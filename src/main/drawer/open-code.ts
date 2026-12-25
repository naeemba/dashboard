import { existsSync } from 'node:fs';
import path from 'node:path';
import type { Refused } from '../../shared/app/bridge';
import { LOCAL_SCREEN } from '../../shared/remote-host/screens';
import { programOnPath } from '../app/node-on-path';

// VS Code opened from Explorer, by its `code` command on the login shell's PATH. Its window opens on the
// host's desk, so only the host's own window is offered one, as with the folder dialog.
// ponytail: `code.cmd`, all Windows has, is no program execFile can run, so Explorer offers nothing there;
// start it through cmd.exe once somebody on Windows asks.

export const NO_CODE: Refused = { refused: 'VS Code\'s code command is not on the login shell\'s PATH here: in VS Code, run "Install \'code\' command in PATH"' };

export function hasCode(screen: string, searchPath: string): boolean {
  return screen === LOCAL_SCREEN && programOnPath(searchPath, 'code') !== undefined;
}

// The folder in a window of its own, or brought forward when it has one, with the file at its line when
// one is named and still there: a deleted file would open as a new, empty one.
export function codeArguments(root: string, name: string | null, line: number | null, exists: (file: string) => boolean = existsSync): string[] {
  const file = name === null ? null : path.join(root, name);
  return file === null || !exists(file) ? [root] : [root, '--goto', line === null ? file : `${file}:${line}`];
}
