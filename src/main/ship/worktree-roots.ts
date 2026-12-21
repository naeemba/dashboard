import { basename, dirname, join, relative as relativePath, resolve, sep } from 'node:path';
import { isInside } from '../panes/shell-directory';

// Where a project's worktrees go and where they are looked for. Kept apart from ship.ts, with nothing
// but paths in it, so projects-file.ts can ask worktreesRefusal of an entry without importing the board.

// Beside the project, by default: nothing to add to an exclude, nvim and ripgrep in the real checkout
// never walk into it, and a delete under dashboard.worktrees/ cannot reach dashboard/. A project's
// projects.yaml `worktrees` puts new ones elsewhere (`setting`, already resolved of `~`: relative to
// the project or absolute; projects-decision-3).
//
// One spelling of where the folder goes, so the doors that look for worktrees (worktreeRoots) cannot
// stop agreeing with the one that makes them.
export function worktreesRoot(projectPath: string, setting = ''): string {
  if (setting !== '') return resolve(projectPath, setting);
  // Through basename and dirname rather than string work, so a trailing slash does not turn
  // /Users/sharp/work/api/ into a folder called ".worktrees".
  return join(dirname(projectPath), `${basename(projectPath)}.worktrees`);
}

// Every folder the app's worktrees of the project may be in: where new ones go, then the default
// beside it, where the ones made before the project named a folder of its own stay. Every door that
// finds a worktree by where it is (the leftover sweep, isLinkedWorktree, the token figures) asks this.
// Only the current setting is known: worktrees in a folder an earlier setting named are no longer
// found, and are the user's to remove (projects-decision-3).
export function worktreeRoots(projectPath: string, setting = ''): string[] {
  return [...new Set([worktreesRoot(projectPath, setting), worktreesRoot(projectPath)])];
}

// Why a `worktrees` setting cannot be the project's: its folder would be the checkout itself or a
// folder above it, which makes every worktree of the repository under it the app's to sweep, or inside
// `.git`, which is git's. null when it can. readProjects says it of the entry.
export function worktreesRefusal(projectPath: string, setting: string): string | null {
  const root = worktreesRoot(projectPath, setting);
  if (isInside(projectPath, root)) return `worktrees ${setting} is the project's folder or one above it; name a folder of its own, like .worktrees`;
  if (isInside(root, join(projectPath, '.git'))) return `worktrees ${setting} is inside .git, which is git's`;
  return null;
}

// The line `.git/info/exclude` needs so worktrees made inside the checkout do not show as untracked
// there, where `git status` would name the folder and a ship's clean-checkout check would refuse on
// it: `/.worktrees/`, anchored at the top. null for a folder outside the checkout. The exclude, never
// the tracked .gitignore, which is the project's own.
export function excludeLine(projectPath: string, root: string): string | null {
  const relative = relativePath(projectPath, root);
  if (relative === '' || !isInside(root, projectPath)) return null;
  return `/${relative.split(sep).join('/')}/`;
}

// The exclude file's text with the line added, or null when it holds it already.
export function excludeWith(text: string, line: string): string | null {
  if (text.split(/\r?\n/).some((each) => each.trim() === line)) return null;
  return `${text}${text === '' || text.endsWith('\n') ? '' : '\n'}${line}\n`;
}
