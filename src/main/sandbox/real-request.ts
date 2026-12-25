import path from 'node:path';
import { followed, realPath, realPlace } from '../app/real-path';
import { wholePath } from '../app/whole-path';
import { isInside } from '../panes/shell-directory';
import { linkBeneath } from './closed-paths';
import { workingFolder, type SandboxRequest, type SandboxRole } from './sandbox-request';
import { TEMPORARY_FOLDERS } from './sandbox-rules';

// A request with every folder the program may write named by where it really is. The library passes over
// a path that is a link or lies under one, so a project opened through a link would be read only, and git
// answers with real paths, which the others are compared with.
//
// A link an agent could have made is not followed: it would choose what the next start opens. What is in
// `.git` is not looked at here: isRecordedWorktree and isOwnGitFolder do that once git has been read.

type RealRequest = { refused: string } | { request: SandboxRequest; notes: string[] };

export const agentLinkRefusal = (link: string): string =>
  `${link} is a link in a folder an agent may write, so an agent could have made it to open where it leads. Name the folder it leads to instead.`;
export const unopenedLinkNote = (link: string): string =>
  `${link} is a link in a folder the agent may write, so the sandbox does not open what it leads to.`;

function realRole(role: SandboxRole): SandboxRole {
  if (role.role === 'worker') return { role: 'worker', worktree: realPlace(role.worktree) };
  if (role.role === 'main') return { role: 'main', project: realPlace(role.project) };
  return { role: 'manager', folder: realPlace(role.folder) };
}

// An empty or relative TMPDIR would be taken from the folder the app runs in, and open that.
function withWholeTemporaryFolder(environment: Record<string, string>): Record<string, string> {
  const { TMPDIR, ...others } = environment;
  return TMPDIR !== undefined && path.isAbsolute(TMPDIR) ? environment : others;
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

export function realRequest(request: SandboxRequest, home: string): RealRequest {
  const { recipe, switches } = request;
  const environment = withWholeTemporaryFolder(request.environment);
  const whole = (name: string): string => wholePath(name, home) ?? name;
  const folders = recipe.folders.map(whole);
  const openFolders = [
    workingFolder(request), ...request.moreFolders, ...folders, request.cacheFolder,
    ...(switches.sharedTemporaryFolder && environment.TMPDIR !== undefined ? [environment.TMPDIR] : []),
  ];
  const openAbove = (name: string): string | undefined => openFolders.find((folder) => isInside(name, folder));
  const settings = recipe.settings.map((one) => ({ ...one, path: whole(one.path) }));
  const held = (recipe.held ?? []).map((one) => ({ ...one, path: whole(one.path) }));
  // Below an open folder it keeps its name: a link there is one the agent can swap.
  const settingsPlace = (name: string): { place: string; link: string | null } => {
    const open = openAbove(name);
    if (open === undefined) return { place: realPlace(name), link: null };
    const place = path.join(realPlace(open), path.relative(open, name));
    return { place, link: linkBeneath(realPlace(open), place) };
  };
  const openedAlone = switches.agentSettings ? settings.map((one) => one.path).filter((name) => openAbove(name) === undefined) : [];
  // The system's temporary folders whatever the switch says: another agent may have them open.
  const writable = [...openFolders, ...request.agentFolders, ...TEMPORARY_FOLDERS].map(realPlace);
  const agentLink = [...openFolders, ...openedAlone].flatMap((name) => followed(name).links).find((link) => writable.some((folder) => isInside(link, folder)));
  if (agentLink !== undefined) return { refused: agentLinkRefusal(agentLink) };
  const unopened = switches.agentSettings ? settings.flatMap((one) => settingsPlace(one.path).link ?? []) : [];
  return {
    request: {
      ...request,
      ...realRole(request),
      recipe: {
        ...recipe, folders: folders.map(realPlace),
        settings: settings.map((one) => ({ ...one, path: settingsPlace(one.path).place })),
        held: held.map((one) => ({ ...one, path: settingsPlace(one.path).place })),
      },
      moreFolders: request.moreFolders.map(realPlace),
      cacheFolder: realPlace(request.cacheFolder),
      environment: realEnvironment(environment),
    },
    notes: [...new Set(unopened)].map(unopenedLinkNote),
  };
}
