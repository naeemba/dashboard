import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { realPath } from '../app/real-path';
import { projectWorktreeRoots } from '../projects/projects-file';
import { isRecordedWorktree } from '../sandbox/git-facts';

// Whether a folder is one of the app's worktrees, from its own `.git`: a file reading
// `gitdir: <checkout>/.git/worktrees/<name>`, and the folder sitting in one of the checkout's worktree
// folders (worktreeRoots: its projects.yaml `worktrees`, and `<checkout>.worktrees` beside it). A
// project's own checkout has a `.git` folder, which does not read as a file, and a submodule's `.git`
// file points into `.git/modules/`, so neither is one. Nor is a bare repository's checkout
// (`gitdir: <repository>.git/worktrees/<name>`, no `.git` folder before `worktrees`), which can be a
// project in its own right: its columns run. Asked of the files because the app's worktree
// records can miss the folder. The command asks it before asking the app
// anything, and isProjectBoard asks it as well. A relative gitdir (`worktree.useRelativePaths`) is
// resolved against the folder, not the process's directory. Both sides go through realPath.
export function isLinkedWorktree(folder: string, rootsOf: (checkout: string) => string[] = projectWorktreeRoots): boolean {
  const checkout = worktreeCheckoutOf(folder);
  if (checkout === undefined) return false;
  const parent = dirname(realPath(folder));
  return rootsOf(checkout).some((root) => realPath(root) === parent);
}

// The checkout whose linked worktree the folder is the top of, from the `gitdir:` of its `.git` file,
// or undefined: a checkout's own `.git` folder, a submodule's (`.git/modules/`), a bare repository's
// checkout and a folder with no `.git` are none. A relative gitdir is resolved against the folder.
export function worktreeCheckoutOf(folder: string): string | undefined {
  try {
    const checkout = /^gitdir: (.*)[/\\]\.git[/\\]worktrees[/\\]/.exec(readFileSync(join(folder, '.git'), 'utf8'))?.[1];
    return checkout === undefined ? undefined : resolve(folder, checkout);
  } catch {
    return undefined;
  }
}

// The same, only when the checkout's repository keeps the folder as its worktree. For whatever a project
// is allowed: an agent can write a `.git` file that names any project, and not that project's record.
export function recordedCheckoutOf(folder: string): string | undefined {
  const checkout = worktreeCheckoutOf(folder);
  if (checkout === undefined) return undefined;
  const own = resolve(folder, readFileSync(join(folder, '.git'), 'utf8').slice('gitdir: '.length).trimEnd());
  const top = realPath(folder);
  return isRecordedWorktree(top, { top, shared: join(checkout, '.git'), own }) ? checkout : undefined;
}
