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
