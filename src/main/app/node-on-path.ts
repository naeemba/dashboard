import { accessSync, constants, statSync } from 'node:fs';
import path from 'node:path';
import type { ShellPath } from './shell-path';

// Whether `node` is on a PATH: the hooks, the dashboard MCP server and every `node "$DASHBOARD_COMMAND"`
// run on the login shell's PATH (shell-path.ts), and without node there they all fail with nothing
// saying why.
export function nodeOnPath(searchPath: string, platform: NodeJS.Platform, isExecutable: (file: string) => boolean): boolean {
  const pathFlavour = platform === 'win32' ? path.win32 : path.posix;
  const program = platform === 'win32' ? 'node.exe' : 'node';
  return searchPath.split(pathFlavour.delimiter).some((entry) => entry !== '' && isExecutable(pathFlavour.join(entry, program)));
}

// A file this user may run: a folder named node is not one, and neither is a file without the bit.
export function isExecutableFile(file: string): boolean {
  try {
    if (!statSync(file).isFile()) return false;
    accessSync(file, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

// A relative entry is passed over: it would name a file of whatever folder this runs in.
export function programOnPath(searchPath: string, program: string, isExecutable: (file: string) => boolean = isExecutableFile): string | undefined {
  return searchPath.split(path.delimiter).filter((folder) => path.isAbsolute(folder)).map((folder) => path.join(folder, program)).find(isExecutable);
}

export const NODE_MISSING = 'node was not found on the login shell\'s PATH: hooks, the dashboard MCP server and dashboard commands need it. Put it on PATH in the shell\'s non-interactive startup (~/.zshenv for zsh)';
// Windows has no login shell to ask (shell-path.ts), so there is no startup file to point at.
export const NODE_MISSING_ON_WINDOWS = 'node was not found on PATH: hooks, the dashboard MCP server and dashboard commands need it';

// The login shell's PATH read, saying once per run when it answered without node. Only an answer the
// shell gave is asked about: a fallback to the app's own PATH is reportingFallback's to say, and its
// answer is kept from then on, so the first one is the only one to ask.
export function warningWithoutNode(read: () => Promise<ShellPath>, platform: NodeJS.Platform, isExecutable: (file: string) => boolean, warn: (message: string) => void): () => Promise<ShellPath> {
  let asked = false;
  return async () => {
    const answer = await read();
    if (answer.ok && !asked) {
      asked = true;
      if (!nodeOnPath(answer.path, platform, isExecutable)) warn(platform === 'win32' ? NODE_MISSING_ON_WINDOWS : NODE_MISSING);
    }
    return answer;
  };
}
