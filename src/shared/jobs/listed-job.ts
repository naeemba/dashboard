// A job as `job list` reads it (jobs.ts's listedJobs), in its order. `place` is a queued job's `2nd`,
// `waits` why it has not started, `ended` how a done one ended, in `job list`'s words.
export type ListedJob = {
  id: string;
  state: 'queued' | 'running' | 'done';
  command: string;
  folder: string;
  // The repository top of `folder`, and the project of the page the first pane that registered it is on.
  worktree: string;
  project: string;
  // Every folder the project's worktrees may be in (projectWorktreeRoots), so the queues screen names a
  // job in one by its project.
  worktreeRoots: string[];
  // The panes that registered it.
  panes: string[];
  queuedAt: string;
  startedAt: string | null;
  endedAt: string | null;
  log: string;
  place: string | null;
  waits: string | null;
  ended: string | null;
};

// How much of a command a row shows before an ellipsis: the queues screen's selected row has it whole
// under it.
export const COMMAND_SHOWN = 72;

const cut = (text: string, limit: number): string => (text.length > limit ? `${text.slice(0, limit - 1)}…` : text);

// The command without the `cd <folder> &&` an agent puts before it, the folder being said elsewhere on
// the row, cut to COMMAND_SHOWN.
export function shownCommand(command: string): string {
  return cut(command.replace(/^(?:cd\s+(?:"[^"]*"|'[^']*'|\S+)\s*&&\s*)+/, ''), COMMAND_SHOWN);
}
