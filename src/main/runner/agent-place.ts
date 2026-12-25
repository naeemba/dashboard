import path from 'node:path';
import type { Refused } from '../../shared/app/bridge';
import { isRefused } from '../actions/action';
import { isInside } from '../panes/shell-directory';
import type { SandboxRole } from '../sandbox/sandbox-request';

// Which role an agent has in a folder, and for which project. A worker's folder is one the app put a
// worktree in: no agent writes in the folder above it, so what stands there is the app's own. Whether git
// still has a worktree on record there is the sandbox's check (isRecordedWorktree).

export type AgentPlace = { project: string; role: SandboxRole };

// Where a session started, looked up again: the folder may be no worktree of the app's any more.
export function placeOfSession(stored: { folder: string; role: SandboxRole['role']; project: string }, place: (folder: string) => AgentPlace | Refused): AgentPlace | Refused {
  const placed = place(stored.folder);
  const isSame = isRefused(placed) || (placed.role.role === stored.role && placed.project === stored.project);
  return isSame ? placed : { refused: `${stored.folder} is no longer what it was when this session started` };
}

export function agentPlace(folder: string, { projects, worktreeRoots, managerFolder }: {
  projects: readonly string[];
  worktreeRoots(project: string): string[];
  managerFolder: string;
}): AgentPlace | Refused {
  if (folder === managerFolder) return { project: managerFolder, role: { role: 'manager', folder } };
  for (const project of projects) {
    // First, since a project can keep its worktrees inside itself.
    const root = worktreeRoots(project).find((each) => folder !== each && isInside(folder, each));
    if (root !== undefined) return { project, role: { role: 'worker', worktree: path.join(root, path.relative(root, folder).split(path.sep)[0]) } };
  }
  const project = projects.filter((each) => isInside(folder, each)).sort((one, other) => other.length - one.length)[0];
  if (project === undefined) return { refused: `${folder} is in no project Dashboard has opened. Open the project first.` };
  return { project, role: { role: 'main', project } };
}
