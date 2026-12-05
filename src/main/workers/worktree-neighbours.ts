import type { Throwaway } from '../actions/worktree/throwaway';

// The other workers whose agents are alive in throwaway worktrees of the same project, said to a new
// `--worktree` worker and in the answer to main. Each worktree has a branch of its own, but a project
// without pull requests has every worker push to the same base: one merged another's half-done
// commit, one push was refused, and main's deploy shipped the wrong commit.
export type Neighbour = { id: string; about: string | undefined };

// The new worker's own pane has no agent yet, so `alive` leaves it out.
export function worktreeNeighbours(
  projectPath: string,
  throwaways: Iterable<[string, Throwaway]>,
  alive: (id: string) => boolean,
  about: (id: string) => string | undefined,
): Neighbour[] {
  return [...throwaways]
    .filter(([other, held]) => held.projectPath === projectPath && alive(other))
    .map(([other]) => ({ id: other, about: about(other) }));
}

const named = (neighbours: readonly Neighbour[]): string =>
  neighbours.map((each) => (each.about === undefined ? each.id : `${each.id} (${each.about})`)).join(', ');

// The line added to the worker's prompt, or none with nobody beside it.
export function neighboursPrompt(neighbours: readonly Neighbour[]): string {
  if (neighbours.length === 0) return '';
  return `\n\nOthers at work in worktrees of this project: ${named(neighbours)}. Pull before you push, and tell main the commit you pushed.`;
}

// The caveat added to main's answer, or none.
export function neighboursCaveat(neighbours: readonly Neighbour[]): string {
  if (neighbours.length === 0) return '';
  return ` (others at work: ${named(neighbours)}; told to pull before it pushes and name the commit it pushed)`;
}
