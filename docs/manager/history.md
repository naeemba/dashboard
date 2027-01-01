# Manager: history

One line per merged change: date and why.

- 2026-09-08 #17 — A first tab that is not a project
- 2026-09-08 #18 — The manager lists what wants you, one row per project
- 2026-09-09 #22 — A waiting pane's last lines, and a key that answers it
- 2026-09-09 #23 — Every open project's board, editable where it sits
- 2026-09-11 #28 — A command run across projects, and a named strip to reach it
- 2026-09-13 #29 — What each pane last printed, and how long ago
- 2026-09-13 #30 — Run the command in a free pane of each marked project
- 2026-09-13 #32 — Close a project from the manager list
- 2026-09-19 #54 — Clean up the numbers on the list and fill the empty page
- 2026-09-20 #58 — The build version along the foot (manager-decision-1)
- 2026-09-28 #63 — A board of the manager's own, kept in the home directory
- 2026-09-28 #64 — Redesign: board counts, worktrees, recent activity
- 2026-09-30 #65 — Name every column and every figure
- 2026-10-01 #66 — A queue of what needs you, and a key to the next one
- 2026-10-25 #81 — A log section
- 2026-11-01 #155 — Terminals in the manager: main-manager and workers in
  ~/.dashboard (manager-decision-2)
- 2026-11-04 #202 — The section strip takes no keyboard focus
- 2026-11-09 #250 — A log entry opens formatted in a popup, stack one frame to a
  line, and copies as JSON
- 2026-11-09 #256 — A command run across projects runs in a systemd scope per
  project under agents.slice (processes-decision-5)
- 2026-11-09 #268 — Each pane's Memory column and the status bar's figure, read
  from its systemd scopes
- 2026-11-16 #302 — A Claude screen's question answered from its row by a digit, main's included
- 2026-11-16 #301 — The manager's workers come back after a restart, listed
  under main-manager (manager-decision-2)
- 2026-11-29 — Needs you calls an agent gone quiet off main's stall, not its own
  30 minutes of pane output: a hung worker's spinner kept the old rule from ever firing
- 2026-12-01 — A queues section lists every project's queued pane starts and the
  machine's jobs, which only `pane queue`, a Claude screen's workers popup and
  `job list` showed
- 2026-12-04 — The queues section reads at a glance, drawn as the feedback
  section: grouped by state with counts, two lines a row with the job card's
  mark, the command alone monospace and without its `cd`, project and worktree
  names, relative times, a start by its title and what it waits on, and a
  cancelled job muted rather than red; one long line a job read as no one could
- 2026-12-21 — A project's column names sit over their own cells: the smaller
  type of the names row had shrunk its `ch` columns, so each name stood one
  column right of its figures
- 2026-12-21 — The market cards moved from above the section strip to the foot
  line beside the build version, which now shows in every section
- 2026-12-21 — One status line replaced the four overview tiles, led by the
  week against the budget cap, the figure the fleet is steered by; a stale
  reading says its age rather than showing green
- 2026-12-21 — A card's pull request whose checks failed is listed in Needs
  you, so red CI is seen from the manager without opening each board
- 2026-12-21 — Z snoozes a Needs you row until it changes or an hour passes,
  so a red pull request someone is already on stops nagging all day
- 2026-12-21 — Each project's row is one fleet line: workers by state, card
  counts, open pull requests, five-hour tokens and its last event
- 2026-12-22 — The selected line's detail shows in a preview column on the
  right, answers walkable with Right; the block under asking rows and Recent
  activity are gone, so the lists stay short and a red pull request says which
  checks failed
- 2026-12-22 — Needs you lists a job that failed in the last hour and a pane
  near its memory cap, so neither waits unseen in the queues section or a
  closed project's rows
- 2026-12-22 — A while-you-were-away line under the projects counts what
  merged, failed, asked and finished since you last looked, each walkable
- 2026-12-22 — The status line says when Claude's usage limit holds the queue
  and how many starts a gate holds, so a stopped fleet shows on the landing page
- 2026-12-22 — The status line unfolds the starts waiting and the jobs running
  and waiting, each with why it waits, so the landing page says what the queue
  holds; the Queues section stays for finished jobs, logs and withdrawing
- 2026-12-22 — Enter on a project walks its panes and worktrees in the preview,
  so the project list stays one line per project
- 2026-12-22 — A failed job's preview shows the end of its log, so what it
  failed on is read without opening the log
- 2026-12-22 — The queues screen names a job in a worktree under the project's
  projects.yaml `worktrees` folder by its project, as it does one beside it,
  rather than as a path inside the project or another repository's name
- 2026-12-23 — The manager's first tabs are the person's pages, Markdoc files
  in ~/.dashboard/pages with Vega-Lite charts, task items that tick in the file
  and ask the manager's agent, live blocks and buttons, so the agent can build
  a plan or a report the person reads and acts on; the old first section is
  named overview
- 2026-12-23 — The tabs are terminal, browser, the pages, then More, which lists the overview, the
  board, the queues, the feedback and the log; the command and notes sections, never used, are gone
- 2026-12-25 — Snoozes are in the app's records with the rest of its state, not in the window's
  storage (manager-decision-4)
- 2026-12-26 — With the manager off its strip names only its terminals and its browser, and More's
  list is read each time it is shown
- 2026-12-29 — A project's row counts its cards not started and in progress, by their columns'
  types: by the names Todo, Doing and Review a board with other names counted nothing
- 2027-01-01 — The v3 look: each screen a panel between the strip and the foot on the app's ground,
  a card's needs led by its priority and column, and the preview a panel down the right
  (manager-decision-12)
