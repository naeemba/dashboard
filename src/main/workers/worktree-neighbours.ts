import type { WorkerState } from '../../shared/app/bridge';
import type { Throwaway } from '../actions/worktree/throwaway';

// The other workers whose agents are alive in throwaway worktrees of the same project, said to a new
// `--worktree` worker and in the answer to main. Each worktree has a branch of its own, but a project
// without pull requests has every worker push to the same base: one merged another's half-done
// commit, one push was refused, and main's deploy shipped the wrong commit.
export type Neighbour = { id: string; about: string | undefined; done: boolean };

// The new worker's own pane has no agent yet, so `alive` leaves it out. An agent whose hooks last said
// done sits idle at its prompt, so it is named done rather than announced as at work (as
// worktreeHeldText does), or main waited on a worker that had finished.
export function worktreeNeighbours(
  projectPath: string,
  throwaways: Iterable<[string, Throwaway]>,
  alive: (id: string) => boolean,
  about: (id: string) => string | undefined,
  state: (id: string) => WorkerState | undefined,
): Neighbour[] {
  return [...throwaways]
    .filter(([other, held]) => held.projectPath === projectPath && alive(other))
    .map(([other]) => ({ id: other, about: about(other), done: state(other) === 'done' }));
}

const named = (neighbours: readonly Neighbour[]): string =>
  neighbours
    .map((each) => {
      const notes = [each.about, each.done ? 'done' : undefined].filter((note) => note !== undefined);
      return notes.length === 0 ? each.id : `${each.id} (${notes.join(', ')})`;
    })
    .join(', ');

const PULL = 'Pull before you push, and tell main the commit you pushed.';
// An agent in the sandbox cannot push to the base (sandbox-decision-11). No word of pushing its own branch: with
// pushing off it is told to push nothing.
const HAND_OVER = 'Leave the project\'s base branch to main: when you commit, tell main your branch and its last commit.';

// The line added to every `--worktree` worker's prompt. The first of a pair has nobody
// beside it yet, but the second is started later and pushes to the same base, so the first is asked too.
export function worktreePrompt(neighbours: readonly Neighbour[], inSandbox: boolean): string {
  if (inSandbox) return `\n\n${neighbours.length === 0 ? '' : `Others in worktrees of this project: ${named(neighbours)}. `}${HAND_OVER}`;
  if (neighbours.length === 0) return `\n\nOther workers may push to this project's base from worktrees of their own. ${PULL}`;
  return `\n\nOthers in worktrees of this project: ${named(neighbours)}. ${PULL}`;
}

// The caveat added to main's answer, or none.
export function neighboursCaveat(neighbours: readonly Neighbour[], inSandbox: boolean): string {
  if (neighbours.length === 0) return '';
  const told = inSandbox ? 'told to leave the base to you and name its branch and last commit' : 'told to pull before it pushes and name the commit it pushed';
  return ` (others in worktrees: ${named(neighbours)}; ${told})`;
}
