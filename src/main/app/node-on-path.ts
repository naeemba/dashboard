import { accessSync, constants, statSync } from 'node:fs';
import path from 'node:path';
import type { ShellPath } from './shell-path';

// Whether `node` is on a PATH. The hooks, the dashboard MCP server and every `node "$DASHBOARD_COMMAND"`
// run on the login shell's PATH (shell-path.ts), and a .zshrc that loaded fnm through zsh-defer, which
// never runs in that read, left node off it: every session's MCP server failed with `Executable not
// found in $PATH` and every hook with `node: command not found`, and nothing said why.
export function nodeOnPath(searchPath: string, platform: NodeJS.Platform, isExecutable: (file: string) => boolean): boolean {
  const way = platform === 'win32' ? path.win32 : path.posix;
  const program = platform === 'win32' ? 'node.exe' : 'node';
  return searchPath.split(way.delimiter).some((entry) => entry !== '' && isExecutable(way.join(entry, program)));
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

export const NODE_MISSING = 'node was not found on the login shell\'s PATH: hooks, the dashboard MCP server and dashboard commands need it. Put it on PATH in the shell\'s non-interactive startup (~/.zshenv for zsh)';

// The login shell's PATH read, saying once per run when it answered without node. Only an answer the
// shell gave is asked about: a fallback to the app's own PATH is reportingFallback's to say, and its
// answer is kept from then on, so the first one is the only one to ask.
export function warningWithoutNode(read: () => Promise<ShellPath>, platform: NodeJS.Platform, isExecutable: (file: string) => boolean, warn: (message: string) => void): () => Promise<ShellPath> {
  let asked = false;
  return async () => {
    const answer = await read();
    if (answer.ok && !asked) {
      asked = true;
      if (!nodeOnPath(answer.path, platform, isExecutable)) warn(NODE_MISSING);
    }
    return answer;
  };
}
