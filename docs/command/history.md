# Command: history

One line per merged change: date and why.

- 2026-11-01 #154 — One dashboard command with board and pane nouns (command-decision-1)
- 2026-11-04 — The dashboard command from any terminal: launcher, starting the app, --help, board
  --project, pane send, project focus (command-decision-2, command-decision-3, command-decision-4)
- 2026-11-16 — `dashboard pr land`: wait for the checks on the head commit, then merge that commit;
  `budget` left out (command-decision-5)
- 2026-11-16 — `dashboard budget`: the 7-day usage against `budget.weeklyCap`, stale or missing
  exits 2 (command-decision-6)
- 2026-11-16 — The app writes `~/.claude/usage-7d.json` from its Claude screens' measure, so
  `budget` reads fresh with no terminal statusline (command-decision-6)
- 2026-11-16 — `pr land` reads a failed merge back from the pull request: merged at the noted commit
  is merged, a network error on the merge or the wait is tried once more
- 2026-11-18 — `pr land` refuses a head no check started on where the repository's merged pull
  requests reported checks, and fast-forwards the base checkout after; bare `dashboard` prints the
  usage, `--version` the installed stamp; `pane list --reports`; `pane --help` says pane
  (command-decision-7)
- 2026-11-23 — `dashboard mcp` serves every command verb but the hooks', `project init`/`remove`
  and `pr land` as MCP tools, and every Claude screen the app starts has it: agents read the command
  from prompts and never ran `dashboard browser` (command-decision-8, command-decision-9)
- 2026-11-24 — `pr wait` waits on a pull request's CI without merging; every gh call in `pr land`
  and `pr wait` is tried again for about four minutes on a network error; a conflicting pull request
  names its files; the verdict is the last line: workers hand-rolled sleep and `gh run view` loops,
  a land gave up on a TLS handshake timeout, and main ran `gh pr view` after every land
- 2026-11-24 — `budget` holds the usage to a weekly cap, a daily pace since the weekly reset, or
  none (`--cap none` exits 0); the app writes the reset time into the reading: a fixed cap went
  stale every day for a user spreading the week evenly (command-decision-10)
- 2026-11-26 — `pr wait` and `pr land` refuse a draft no checks start on, saying to mark it
  ready, since a repository's CI may skip a draft; a draft whose checks run is waited on.
  `pr create`, `pr ready` and `pr comment` look at the pull request before trying again after a
  GitHub 5xx or lost answer, and `create` and `ready` look first: workers retried `gh pr create`
  by hand after a 502 that had opened it (command-decision-11)
- 2026-11-26 — `pr land` sends a conflict to the agent on the branch (`pane conflicted`, which
  sends `/pr-conflicts <n>`), waits on its push, 90 minutes across every hand-off, and lands it:
  six lands in a day were refused for conflicts, each relayed by main by hand at 10-15 minutes
  and a CI run
- 2026-11-28 — `pr wait` and `pr land` merge and push a conflict git merges cleanly themselves:
  GitHub ignores `merge=union` on `history.md`, and in 5 sessions a clean merge-tree was reported as
  `git could not name the files`, each costing a merge, a full check, a push and a CI run by hand
- 2026-11-28 — A pane's commands are a copy in userData, so a rebuild no longer reaches the panes
  of the running app before its restart: 16 "restart the app" refusals in a day
  (command-decision-12)
- 2026-11-28 — `pr wait` and `pr land` read the head again after `gh pr checks --watch` and wait
  on a moved one from the start: the watch follows the head, and a wait printed `checks passed on
  725bf5f` after e6a9db4 was pushed, though 725bf5f's check had failed
- 2026-11-29 — `pane failed`, the StopFailure hook, no longer starts a Dashboard that has quit: the
  start rule named only `notify`, so a terminal worker kept by the pane host whose turn ended
  `overloaded` opened a window nobody asked for. One `HOOK_VERBS` list now feeds the start rule and
  the cross-build check (command-decision-2)
- 2026-11-29 — every typed flag reads `--name=value` as well as `--name value`, anywhere in the
  words: `pane start "fix the login" --card=6392d997` had run in the project's main checkout with
  the flag in its prompt, and `board list --project=crm` and `pr comment 12 --body=done` were
  refused. An unknown `--word` in a pane prompt is now refused (command-decision-13)
- 2026-11-30 — `pr land` and `pr wait` pass a pull request with no checks when no workflow's
  `pull_request` or `push` filters take its changed files, and a head whose checks all skipped is
  no run: new-crm #1351 and #1352, docs only, were refused, and #1328's skipped draft runs read as
  green. Skipped a minute on is judged as none, so a ready one passes only when no workflow takes
  its files, even in a repository no merged pull request reported a check in; a check still queued
  after the watch is watched again a minute on; every workflow is read at the base as well as the
  head, so one main gained is not missed; and a ref with no workflows folder has no workflows
  (command-decision-14)
- 2026-11-30 — every pane is given `PORT` and `DASHBOARD_PORTS`, a range of ten it leases from one
  table every copy of the app shares, held by its project and place through a restart and freed
  when it closes or a launch finds no shell for it, at `leasedPaneEnvironment`, the one place both
  pane doors build a pane's environment: a worker found 3000 held by another worktree's dev server
  and nearly killed it (retro 2.62.0)
- 2026-11-30 — `pr ready` refuses a draft that conflicts with its base, naming the files, and the
  review prompt marks through it: new-crm #1353 was marked ready after main moved under it, and its
  merge of main then needed a person's approval
- 2026-11-30 — `pr comment` takes `--body-file` and `-F` as gh does, `-` for standard input: a
  worker's `pr comment 1347 --body-file /tmp/x.md` was refused three times, and once the refusal hid
  behind `| tail -1` while a chained command ran on. `board_add`'s tool says to ship with the id it
  prints after it answers: main shipped `PLACEHOLDER` in the same batch
- 2026-11-30 — A `job` noun and job_ tools: a heavy run is registered with the app's job queue
  and its result typed back into the session (jobs-decision-1)
- 2026-11-30 — every pane, screen and main runs with `TMPDIR`, `TMP` and `TEMP` at a folder of its
  own under the cache home, freed with its ports; each job and manager task gets one of its own:
  the tmpfs `/tmp` held 9.4G of caches no memory cap counted (command-decision-15)
- 2026-12-04 — `docs next-id` prints the next docs id free on the base branch and in open pull
  requests: workers numbered one with a shell loop over every diff, one exiting 128 on FETCH_HEAD
- 2026-12-06 — `pr land` merges again when GitHub refused with `Base branch was modified` and the
  base gained only `.dashboard/` files since the checks: board writes landed between a land's check
  and its merge and stopped it twice, though they never change what CI tested
- 2026-12-07 — `pr create` runs gh in the worktree it was called from, not the checkout projectRoot
  answers for a project with no board of its own, and refuses `--project`: 12 of 12 workers' first
  create was refused there
- 2026-12-07 — `pr land` says a pane it kept in its verdict with `pane finish <id>`, skips the
  minute's wait for CI in a repository with none and no workflow to start, and prints a failed
  check's tests and whether they are in the diff instead of gh's table: main called a kept pane
  empty twice, nine no-CI lands waited a minute each, and a flaky test outside the diff took seven
  calls to find
- 2026-12-08 — `budget` says how far over the cap the usage is, and a command run in a pane from
  a folder in no project takes the pane's project: the pragma cap took three raises in two hours,
  and `cd /tmp && … pane queue` was refused for /tmp
- 2026-12-08 — a main is told the verbs a new build added, the browser tools' descriptions say how
  to use them, and `workers --model` and `--effort` set the workers' defaults: a main told the
  person for an hour it could not set the workers' model, and a session used 5 of 21 browser tools
- 2026-12-09 — the Files list names pull-request-head.ts, base-moved.ts and workflow-triggers.ts:
  someone looking for where a land reads a conflict, or a base move that was only board commits,
  did not find the file
- 2026-12-09 — `board_show` takes `id` as well as `ids`, as every other card tool takes one: a
  session called it with `{ "id": … }` and was told show needs a card id
- 2026-12-09 — the Files list names flags.ts, where a mistyped `--flag` is refused: someone looking
  for that refusal did not find the file. sleep.ts is deleted, unused since the job queue replaced
  the heavy-run wait
- 2026-12-18 — `dashboard app restart` restarts the app onto a build installed over it, the one door
  an agent uses, on the person's yes; the app takes it, and `job list`, from a newer command
  (updates-decision-2)
- 2026-12-20 — `pr land` starts over when its merge meets a moved base, merges a clean merge of
  the base without waiting on CI again once its checks passed, and `pr wait` and `pr land` keep
  waiting on a workflow run queued on the head: four of six parallel lands died on a moved base, a
  land re-queued behind ten runs on one runner each time main moved, and a queued run was refused as
  CI that never started (command-decision-18)
- 2026-12-25 — The session socket moved from the temporary folder into userData, where an agent in
  the sandbox cannot see it (command-decision-4); a hidden `agent` noun
- 2026-12-25 — `dashboard profile list` and `which`: what a start would use, and why (docs/agents)
- 2026-12-25 — `dashboard message send`: one session writes to another through the app, which keeps
  the message until it arrives (messages-decision-7)
- 2026-12-25 — `dashboard guide [<topic>]`: how an agent uses one part of the app (docs/agents)
- 2026-12-25 — An agent in the sandbox reaches the running app, for a list of commands: before,
  `pane`, `browser`, `job`, `message` and `feedback` all failed for it (command-decision-19)
- 2026-12-30 — `pr land` asks the agent on a conflicting branch in plain words to resolve it and
  push, where it sent `/pr-conflicts` (skills-decision-7)
- 2026-12-31 — `board review` and its tool are gone (ship-decision-12)
