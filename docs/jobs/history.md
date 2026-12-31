# Jobs: history

One line per merged change: date and why.

- 2026-11-30 — Heavy runs go through a machine-wide job queue the app runs,
  their results typed into the asking session; the guard refuses them in an
  agent's own call, after eight panes' checks at once reached a load of 57-80
  (jobs-decision-1)
- 2026-12-01 — A package manager's workspace option (`-w api`, `--filter web`)
  no longer reads as a target, and two folders or more are a whole run: a
  backend typecheck and three-folder test runs got past the guard on its first
  day (jobs-decision-1)
- 2026-12-01 — A job takes a plain `VAR=value` and a `type-check:backend`
  script, names the heap each job has when it refuses `NODE_OPTIONS`, and
  refuses a `cd` to a missing folder: 13 registrations were refused and
  registered again in one day (jobs-decision-8)
- 2026-12-01 — The manager's queues section lists the jobs, opens a job's log
  and cancels any project's job: the queue showed nowhere but `job list`
- 2026-12-03 — A job's result leads with what failed, pulled from the log: a
  failing run's last lines are its summary, so sessions grepped the log for
  `FAIL` and `error TS` by hand, 26 times in 12 sessions
- 2026-12-03 — The guard sees a heavy run inside a subshell or behind xargs,
  and no longer refuses `V=$(…vitest)`: whole runs in `( … | tail)` got past it
- 2026-12-03 — job run drops a `NODE_OPTIONS` heap rather than refusing it, and
  starts a `cd` that finds no folder from a subfolder at the worktree's top: 4
  heap refusals and 3 failed `cd`s in a sweep of 51 sessions
- 2026-12-03 — `job run --wait`: a workflow subagent waits on its job in its
  call, and the guard names it to one, instead of polling `job list`
- 2026-12-03 — the guard registers a lone whole run itself and answers
  `registered jN`: 8 of 33 refusals in the 2.66 sweep were the run alone,
  retyped as `job run` at the cost of a turn
- 2026-12-04 — the heavy-run guard reads a run inside a `find -exec`, behind `time xargs` and
  behind `stdbuf`, through the reader every guard shares: `find . -exec pnpm test \;` ran in the
  call (workflow-decision-7)
- 2026-12-04 — the heavy-run guard reads a run's wrappers through the reader every guard shares,
  where its own reading took a flag's value for the program: `stdbuf -o L pnpm test` and
  `timeout -s KILL 60 pnpm test` ran in the call, and `timeout -s KILL 60 xargs npx vitest run` was
  not read as xargs
- 2026-12-04 — a job's `Failed:` block and `pnpm check`'s reasons read the run's output with one
  set of matchers, where each kept its own copy and a fix to one left the other matching the old way
- 2026-12-04 — a linter given two folders or more and a project's `package` script are heavy: job
  run refused `eslint` over several folders three times in a row while the guard let it run in the
  call, and refused `pnpm run package`, which two workers then ran in their own call
- 2026-12-06 — a refused line that held an edit says its edits did not run, job run refuses in
  the guard's words, a subagent is told the queue as it starts, and a runner fed by a loop's
  variable is refused like xargs: 26 refusals in a day of new-crm, 11 of them an edit lost with its
  check and 15 subagents that did not know the queue
- 2026-12-06 — a test runner rooted at `/`, the home folder or `/tmp` is heavy and told to move
  its file into the worktree: `vitest run --root / /tmp/pr558/probe.test.ts` passed the guard as
  one file and was killed at 3.5G in a pane's 4G scope twice in a day
- 2026-12-07 — up to three folders are a targeted run, a literal `NAME=value` on the line is read
  as its value, and the refusal leads with what tripped it and names the edit that did not run: 25
  of 32 refusals in a day held only two or three folders, and 16 lost an edit with the check
- 2026-12-07 — job run takes a targeted run of a runner or linter, alone or beside a whole one,
  answers a command it does not know as that, and a project with no check it knows is told its
  checks run in the agent's own call: a chain was refused four times in 71 s, and 14 subagents sent
  a Python project's half-second check to the queue (jobs-decision-14)
- 2026-12-08 — a job's result ends on how it ended, and the guard refuses `job run --wait` piped or
  in the background and the `job_run` tool to a subagent: review subagents piped the wait through
  `tail`, cutting the verdict, and a subagent's `job_run` woke its worker (jobs-decision-15)
- 2026-12-08 — the line the guard hands back drops a `cd` whose `( … )` or `sh -c` closed before the
  run, and brackets one a later run would inherit, as does the edit it asks for first:
  `(cd web && sed -i … x.ts) && pnpm test` was handed back as `cd web && pnpm test`, web's suite
  where the line ran the root's
- 2026-12-09 — a `cd` behind `time (` is handed back from its verb on, in the job and in the
  edit asked for first: `sed -i … x.ts && time (cd web && pnpm test)` registered
  `time (cd web && pnpm test`, which bash refused unbalanced
- 2026-12-09 — a heredoc's body is read as text by the whole guard, not only by the rest of the
  line it names: `cat > notes.md <<'EOF'` holding `cd web && pnpm test`, beside a targeted
  vitest, was refused and handed back the body's `cd web && pnpm test` as the job
- 2026-12-19 — job run takes any command that ends: a known check is still allowed unjudged, any
  other is left to auto mode's verdict, after main's `codegraph index` was killed at its own call's
  4G cap with no queue to send it to (jobs-decision-16)
- 2026-12-25 — A job's result for a worker being replaced goes to its main, and one whose project is
  closed waits for it to open: both were dropped (messages-decision-1)
- 2026-12-25 — An agent of the runner registers jobs, each run in a sandbox like the agent's
  (jobs-decision-17)
- 2026-12-26 — With jobs off the guard lets a heavy run go in the pane, and the review prompt says
  nothing of the queue
- 2026-12-31 — The queue reads `/proc` 50 processes at a time, and `job list` and the queues screen
  show the last look's reasons: one look had held the app for up to 0.18 s
