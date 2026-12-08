import { parseEveryWorktree } from '../../shared/ship/git-worktrees';
import { blockingChanges, fastForwardFailure } from '../ship/ship';
import { namedFiles } from '../../shared/ship/named-files';
import { failureLine } from './failure-line';
import type { GitPort } from './pull-request-cli';

// After `pr land` merges, the local checkout of the base branch is behind it, and every land was
// followed by a git pull by hand. The checkout on that branch is the project's own folder or any
// worktree of its repository, whichever has it; it is fast-forwarded only when nothing is
// uncommitted there, `.dashboard/` aside as for a ship (blockingChanges), and only by --ff-only, so
// nothing of the user's is ever merged or overwritten. It fetches the project's remote (projectRemote,
// the one a ship cuts from) and merges <remote>/<base>, as a ship does (ship-flow.ts), so a
// base with no upstream set is fast-forwarded all the same. Every answer is a line: the merge already
// happened, so none of this fails the land.
//
// A ship runs it too, with `fetch: false`: it has fetched already, under its own time cap, and goes on
// from the remote whatever the answer. `behind` is a checkout on the base branch left where it was,
// which the ship logs; no checkout on the base branch at all is not.

export type FastForwardAnswer = { line: string; behind: boolean };

// The one `merge --ff-only` of a checkout in src/main, for an async git here and the board sync's
// blocking one alike (a test fails on any other); its refusal reads through fastForwardFailure, but for
// a `--from` throwaway's (worktree/make.ts), a checkout git just added, with no untracked file to name.
export const fastForwardWords = (target: string): string[] => ['merge', '--ff-only', target];

// A git that throws (none installed) is a line too, for the land and the ship alike.
export function fastForwardCheckout(
  git: GitPort, projectFolder: string, remote: string, base: string, { fetch = true } = {},
): Promise<FastForwardAnswer> {
  return forward(git, projectFolder, remote, base, fetch)
    .catch((error: unknown) => ({ line: `${base} is not fast-forwarded: ${failureLine(error)}`, behind: true }));
}

async function forward(git: GitPort, projectFolder: string, remote: string, base: string, fetch: boolean): Promise<FastForwardAnswer> {
  const worktrees = await git(projectFolder, ['worktree', 'list', '--porcelain']);
  if (!worktrees.ok) return { line: `${base} is not fast-forwarded: ${worktrees.output}`, behind: true };
  const folder = parseEveryWorktree(worktrees.output, projectFolder).find((worktree) => worktree.branch === base)?.worktreePath;
  if (folder === undefined) return { line: `no checkout is on ${base}, so none is fast-forwarded`, behind: false };
  const notForwarded = (why: string) => ({ line: `${base} in ${folder} is not fast-forwarded: ${why}`, behind: true });
  const status = await git(folder, ['status', '--porcelain', '--untracked-files=no']);
  if (!status.ok) return notForwarded(status.output);
  const dirty = blockingChanges(status.output);
  if (dirty.length > 0) return { line: `${base} in ${folder} has uncommitted changes (${namedFiles(dirty)}), so it is not fast-forwarded`, behind: true };
  if (fetch) {
    const fetched = await git(folder, ['fetch', remote, base]);
    if (!fetched.ok) return notForwarded(fetched.output);
  }
  const merged = await git(folder, fastForwardWords(`${remote}/${base}`));
  return merged.ok ? { line: `fast-forwarded ${base} in ${folder}`, behind: false } : notForwarded(fastForwardFailure(merged.output));
}
