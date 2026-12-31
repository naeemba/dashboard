import type { WorkerState } from '../../shared/app/bridge';

// Why `pane run --card` or `--in`, a ship or a column's run will not start an agent in `worktree`: `holder`'s agent stands there
// (agentAtWorkIn). One whose hooks last said done sits idle at its prompt, which `pane list` shows as
// done: "already has an agent at work" read as a contradiction, and main had to guess what to run.
export function worktreeHeldText(holder: string, worktree: string, state: WorkerState | undefined): string {
  if (state === 'done') return `${holder} is idle (done) and holds ${worktree}: pane send ${holder} to continue it, or pane release ${holder}`;
  return `${holder} already has an agent at work in ${worktree}`;
}

// The pane holding a worktree and the refusal above, asked as one question so no door words it alone.
export type WorktreeHeld = { holder: string; refused: string };
