import path from 'node:path';
import { realPath, realPlace } from '../app/real-path';
import { wholePath } from '../app/whole-path';
import { isInside } from '../panes/shell-directory';
import { workingFolder, type SandboxRequest, type SandboxRole } from './sandbox-request';

// A request with every folder the program may write named by where it really is. The library passes over
// a path that is a link or lies under one, so a project opened through a link would be read only, and git
// answers with real paths, which the others are compared with.

function realRole(role: SandboxRole): SandboxRole {
  if (role.role === 'worker') return { role: 'worker', worktree: realPlace(role.worktree) };
  if (role.role === 'main') return { role: 'main', project: realPlace(role.project) };
  return { role: 'manager', folder: realPlace(role.folder) };
}

function realEnvironment(environment: Record<string, string>): Record<string, string> {
  const real = { ...environment };
  if (environment.TMPDIR !== undefined) real.TMPDIR = realPlace(environment.TMPDIR);
  // fnm's folders on the PATH are links in the runtime folder, which is hidden, and the program would
  // quietly get another version of Node.
  if (environment.PATH !== undefined) {
    real.PATH = environment.PATH.split(path.delimiter).map((folder) => (path.isAbsolute(folder) ? realPath(folder) : folder)).join(path.delimiter);
  }
  return real;
}

export function realRequest(request: SandboxRequest, home: string): SandboxRequest {
  const { recipe, switches } = request;
  const whole = (name: string): string => wholePath(name, home) ?? name;
  const folders = recipe.folders.map(whole);
  const openFolders = [workingFolder(request), ...request.moreFolders, ...folders];
  // A closed one keeps its name below an open folder: a link there is one the agent can swap, and the
  // start says so. An open one is where its text really is.
  const settingsPlace = (name: string): string => {
    const open = switches.agentSettings ? undefined : openFolders.find((folder) => isInside(name, folder));
    return open === undefined ? realPlace(name) : path.join(realPlace(open), path.relative(open, name));
  };
  return {
    ...request,
    ...realRole(request),
    recipe: { ...recipe, folders: folders.map(realPlace), settings: recipe.settings.map((one) => ({ ...one, path: settingsPlace(whole(one.path)) })) },
    moreFolders: request.moreFolders.map(realPlace),
    cacheFolder: realPlace(request.cacheFolder),
    environment: realEnvironment(request.environment),
  };
}
