import type { ExplorerPlace } from '../../shared/drawer/changes';
import type { GitWorktree } from '../../shared/ship/git-worktrees';
import { worktreeHolding } from '../workers/run-folder';

// The folders a project's Explorer can show: its own checkout first, under the path the app has it by,
// then every other worktree of its repository, the main checkout among them when the project is itself a
// worktree. Each with the panes standing in it. `real` spells a path as git does.
export function explorerPlaces(
  projectPath: string, worktrees: readonly GitWorktree[], panes: readonly { id: string; directory: string }[], real: (path: string) => string,
): ExplorerPlace[] {
  const project = real(projectPath);
  const paths = worktrees.map((worktree) => real(worktree.worktreePath));
  const holding = panes.map(({ id, directory }) => ({ id, folder: worktreeHolding(real(directory), project, paths) }));
  const panesIn = (folder: string | undefined): string[] => holding.filter((pane) => pane.folder === folder).map((pane) => pane.id);
  const own = worktrees.find((_worktree, index) => paths[index] === project);
  return [
    { path: projectPath, branch: own?.branch ?? '', checkout: true, panes: panesIn(undefined) },
    ...worktrees.filter((worktree) => worktree !== own).map((worktree) => ({
      path: worktree.worktreePath, branch: worktree.branch, panes: panesIn(real(worktree.worktreePath)),
    })),
  ];
}
