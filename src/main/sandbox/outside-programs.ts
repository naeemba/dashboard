import { homedir, userInfo } from 'node:os';
import path from 'node:path';
import { programOnPath } from '../app/node-on-path';
import { realPath } from '../app/real-path';
import { isInside } from '../panes/shell-directory';
import { workingFolder, type SandboxRequest } from './sandbox-request';
import { sandboxRules, TEMPORARY_FOLDERS } from './sandbox-rules';

// The programs that make the sandbox, and the ones run outside it for an agent (door.ts, job-sandbox.ts), have the person's
// full rights. So they are looked up on a PATH from the app, never one a program made, and never where the
// program may write: an agent could leave its own `bwrap` in a `node_modules/.bin` and be started
// unprotected.
const NAMES = ['systemd-run', 'bwrap', 'socat', 'rg', 'ip', 'which', 'bash', 'sh', 'git', 'git-lfs', 'gh', 'glab', 'ssh', 'node'];

export type OutsidePrograms = {
  // The folders left to look in, as a PATH.
  searchPath: string;
  find: (name: string) => string | undefined;
};

export function outsidePrograms(searchPath: string, mayWrite: string[]): OutsidePrograms {
  const writable = mayWrite.map(realPath);
  const isSafe = (file: string): boolean => !writable.some((folder) => isInside(file, folder));
  // A link in a safe folder can lead to a file that is not, so a folder with one of those goes whole: the
  // library looks some names up by itself, and would find it.
  const folders = searchPath.split(path.delimiter).filter((folder) => path.isAbsolute(folder)).map(realPath)
    .filter((folder) => isSafe(folder) && NAMES.every((name) => isSafe(realPath(path.join(folder, name)))));
  const safePath = folders.join(path.delimiter);
  return { searchPath: safePath, find: (name) => programOnPath(safePath, name) };
}

// Those that no agent of any project can put there. `request` has its folders by where they are (real-request.ts).
export function outsideEveryAgent(request: SandboxRequest, searchPath: string): OutsidePrograms {
  return outsidePrograms(searchPath, [
    ...sandboxRules(request, { home: homedir(), userId: userInfo().uid, git: null }).mayWrite,
    // Of other agents too, whatever is open to this one.
    workingFolder(request), ...(request.gitFolder === null ? [] : [request.gitFolder]), ...request.agentFolders, ...request.moreFolders, ...TEMPORARY_FOLDERS,
  ]);
}
