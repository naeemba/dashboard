import { baseName } from '../../shared/app/base-name';
import { slug } from '../../shared/app/slug';
import { uniqueName } from '../projects/projects-first';
import { MANAGER_FOLDER } from '../manager/manager-terminals';
import { textValues } from '../../shared/app/is-record';
import type { KeptRows } from '../records/state';

// The name each project's sessions go by (`main-api-2`): given the first time its folder opens, kept in the
// records and never given to another folder (workers decisions.md, "`<project>` is the
// folder's own").

// The folder's last segment as it can go in a session name: a space or a slash there is one more thing
// to quote in a message.
function folderSlug(projectPath: string): string {
  return slug(baseName(projectPath)) || 'project';
}

// The manager's folder is `.dashboard`, which would slug to the same `dashboard` as a checkout of this
// app. In every reading, so no folder is ever given its name.
const MANAGER = { [MANAGER_FOLDER]: 'manager' };

let names: Record<string, string> = { ...MANAGER };
let kept: KeptRows | undefined;

// Read once at launch, before any project opens.
export function readProjectNames(from: KeptRows): void {
  kept = from;
  names = { ...textValues(from.read()), ...MANAGER };
}

// The project at `projectPath` opened: given its name if it has none yet.
// ponytail: every folder ever opened keeps a row, a few bytes each; forget closed ones if it ever matters.
export function holdProjectName(projectPath: string): void {
  if (names[projectPath] !== undefined) return;
  names[projectPath] = uniqueName(folderSlug(projectPath), new Set(Object.values(names)));
  kept?.write(names);
}

// A path never opened, a worktree's or a task's, goes by its folder.
export function projectName(projectPath: string): string {
  return names[projectPath] ?? folderSlug(projectPath);
}

// By path, one whose folder was deleted or moved since included.
export const openedProjects = (): string[] => Object.keys(names);
