// The longest background run a session may ask for, shared by every prompt that waits on CI or runs a
// server.
export const LONGEST_BACKGROUND_RUN = 'run_in_background, timeout 7200000, the longest allowed';

// Said by a shipped card's prompt and the dashboard-browser skill: the 30-minute background default kills
// a dev server or checks still in use, one left running after the report keeps the worker paused, and
// what runs on its card next with it, and a taken port may be another worktree's server.
export const LONG_RUNS = 'A dev server, or anything else that can run past two minutes and is no heavy run, goes in the background'
  + ` (${LONGEST_BACKGROUND_RUN}): left to the default, it is killed at 30 minutes. After a notice that`
  + ' one stopped at its time limit, read its output file before running it again. Stop any server you'
  + ' started before you report: one still running keeps your pane paused, and what'
  + ' runs on your card next waits on it. A server listens on $PORT, your pane\'s own (DASHBOARD_PORTS'
  + ' names its range of ten), never a default like 3000, which another worktree\'s server may hold:'
  + ' never kill a server you did not start.';
