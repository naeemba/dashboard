# Processes: history

One line per merged change: date and why.

- 2026-12-04 — A kill for memory names the process killed, with its command
  line: two kills of a 3.6G `MainThread` said only that something was killed
- 2026-12-03 — An agent's scope runs vitest with one worker per 2G of its cap:
  a run of one folder forked nine and was killed at the 4G cap
- 2026-12-01 — Capped scopes and the slices lose MemoryHigh and swap, so a pane
  over its share is killed at its cap instead of swapped for minutes while
  every other pane stalls on the same disk (processes-decision-11)
- 2026-11-30 — Every capped scope gives node a heap of 75% of its MemoryHigh, so
  a job's tsc no longer aborts at node's 2G default under an 8G cap
  (processes-decision-10)
- 2026-11-30 — Agents and mains boxed for light work at 3G/4G and 1024 tasks,
  settings with a per-project override, and a command killed at the cap told
  so to the agent and its main (processes-decision-1, 8, 9)
- 2026-11-30 — A job scope kind under a new jobs.slice, for the job queue's
  heavy runs (jobs-decision-3)
- 2026-11-30 — Capped scopes run OOMPolicy=continue, so one out-of-memory job
  no longer kills the whole pane, and an agent the kernel kills is reported as
  that (processes-decision-7)
- 2026-11-29 — A closed project stops its panes' scopes through the panes'
  stopOrWarn, so a change to a stop that fails reaches every door
- 2026-11-20 — A main session's scope is stopped when the app quits or is
  killed, and the next launch stops what an earlier one left, so a worker's
  report never reaches an orphaned main (processes-decision-6)
- 2026-11-16 #297 — A pane whose scope its close could not stop is a warning in
  the log, as the close key shows nothing (#259)
- 2026-11-09 #268 — Each pane's and session's memory read from its scope every
  five seconds, shown on the manager's rows and the status bar; the screen host
  answers each kept session's unit
- 2026-11-09 #260 — Enter on an exited pane (pane.restart) and a kept shell
  pane.restore does not take back stop the old shell's scope
- 2026-11-09 #257 — Closing a project, and a dispatch that starts a pane's shell
  over, stop the scope the old shell ran in
- 2026-11-09 #256 — Claude screens' sessions (in the app and the screen host)
  and the manager's tasks run in scopes of their own under agents.slice
  (processes-decision-5)
- 2026-11-09 #255 — A pane's scope is stopped when the pane closes or is
  released, so what its shell detached ends with it
- 2026-11-09 #253 — Each pane's shell runs in a systemd scope of its own, agents
  capped under agents.slice (processes-decision-1 to 4)
