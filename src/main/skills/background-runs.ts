// The longest background run a session may ask for, shared by every prompt that waits on CI or runs a
// server. Here, not in review.ts, so review.ts can hand LONG_RUNS on without the two importing each other.
export const LONGEST_BACKGROUND_RUN = 'run_in_background, timeout 7200000, the longest allowed';

// Said by a shipped card's prompt and the dashboard-browser skill: left at the 30-minute background default, a dev
// server died mid-session and checks were killed (retro 2026-11-28). And one left running after the
// report held the worker paused, and the review of its pull request with it (retro 2026-11-30). A
// worker that found 3000 taken by another worktree's server nearly killed it (retro 2.62.0).
export const LONG_RUNS = 'A dev server, or anything else that can run past two minutes and is no heavy run, goes in the background'
  + ` (${LONGEST_BACKGROUND_RUN}): left to the default, it is killed at 30 minutes. After a notice that`
  + ' one stopped at its time limit, read its output file before running it again. Stop any server you'
  + ' started before you report: one still running keeps your pane paused, and a review the app would'
  + ' start on your pull request waits on it. A server listens on $PORT, your pane\'s own (DASHBOARD_PORTS'
  + ' names its range of ten), never a default like 3000, which another worktree\'s server may hold:'
  + ' never kill a server you did not start.';
