import { isWorker, paneFromId } from '../../shared/panes/terminals';
import { worktreeWithin } from '../workers/run-folder';
import { isInside } from './shell-directory';

// What the worktree question reads off the open panes: their ids, whether each runs an agent, the
// folder each was started in, and the disk.
export type PanesStanding = {
  ids: Iterable<string>;
  agentIn(id: string): boolean;
  directoryOf(id: string): string | undefined;
  holdsWorktree(folder: string): boolean;
  realPath(path: string): string;
};

// The worker whose agent is at work in this worktree, or undefined: two agents in one checkout write
// over each other's work, so every door that starts one there refuses on this answer — a ship of a card
// already shipped, a review's start, `pane run --card` and `pane run --in`. A worker counts when it
// stands in the worktree and not in a worktree nested below it. The card's recorded pane needs no
// question of its own: its agent was started in the worktree, so it stands there; asking only the
// recorded pane let a ship start a second agent beside one `pane run --in` had put there. Both sides are real paths, since the
// worktree comes from git and the pane's folder is as it was typed: compared as spelled, a worker
// opened at ~/code/api.worktrees/x was not seen inside /mnt/data/code/api.worktrees/x.
// `except` is a pane the caller has already asked about in its own terms: a review start takes the
// card's own pane, whose agent sits at its prompt once the card is done, and asks of it only whether it
// is still working.
export function agentAtWorkIn(worktree: string, panes: PanesStanding, except?: string): string | undefined {
  return agentsAtWorkIn(worktree, panes).find((id) => id !== except);
}

// Every one of them, for a door that types to one rather than refusing (pane.comment).
export function agentsAtWorkIn(worktree: string, panes: PanesStanding): string[] {
  const real = panes.realPath(worktree);
  return [...panes.ids].filter((id) => {
    const directory = panes.directoryOf(id);
    if (!isWorker(paneFromId(id).index) || !panes.agentIn(id) || directory === undefined) return false;
    const there = panes.realPath(directory);
    return isInside(there, real) && worktreeWithin(there, real, panes.holdsWorktree) === undefined;
  });
}
