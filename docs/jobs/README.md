# Jobs

The machine-wide queue of heavy runs: every whole test suite, build, typecheck
or lint an agent of the app's would run goes here, and the app runs a few at a
time and types each result into the session that asked.

## What it does

The 2.62.0 retro (2026-11-30): eight panes ran their own checks at once. The
load reached 57-80 on 16 cores, tsc was killed for memory twice, timings
skewed, and three workers sat idle for 4.5 hours after their background check
died without a word. The heavy-run wait before this (workflow-decision-14) held
a heavy call for up to nine minutes, then let every waiter start at once.

Now:

- **The guard refuses a heavy run** in the Bash call of any session the app
  starts, main and workers, and hands back the line that registers its heavy
  part (jobs-decision-1), and lets it run when jobs is turned off. It refuses and never rewrites the
  call. It also refuses `systemd-run` and a write to `cgroup.procs`, the two ways out of a pane's
  scope. Test files, a filter or up to three folders, none of them the root or a source root (`.`,
  `src`, `features/`), `--watch`, `--version`, `lint-staged` and git's own hooks still run in the
  call; four folders or more, or the root or a source root, to a test runner or a linter
  (`eslint src`), a `package` script (the build docs/performance makes), or a script given a
  workspace (`npm run type-check -w api`), are heavy, as is one inside a subshell
  (`(pnpm lint 2>&1 | tail -5)`), a `sh -c` or a `find -exec`, after a loop's or an `if`'s keyword
  (`do pnpm test`), or behind a wrapper whose flag takes a value (`stdbuf -o L pnpm test`,
  `timeout -s KILL 60 pnpm test`, handed back as `pnpm test`), read by the wrapper reader every
  guard shares. A runner behind `xargs` (or `time xargs`, `timeout -s KILL 60 xargs`) with no files
  of its own, or given a shell variable in a loop (`for f in …; do npx vitest run $f; done`), is
  refused, as without them it is the whole run: name the files on one line (a loop over literal
  files is handed back as that one run), or register the whole run, handed back without its variable
  (jobs-decision-12). A plain `NAME=literal` set earlier on the line is read as its value first
  (`T=a.test.ts && npx vitest run $T` runs), up to where the name is set again, and inside single
  quotes only when exported; one set by `$( )` is not (jobs-decision-13). A typechecker behind xargs
  is heavy whatever it is fed, so its line comes back without xargs. The queue's gate does not count
  an xargs process, whose files its argv never shows.
- **A test runner rooted at a drive's root, the home folder, one above it
  (`/`, `/home`) or `/tmp`** (`--root`, `-r`, `--dir`, `--rootDir`,
  `--rootdir`, `--roots`) is heavy whatever it is given, as it crawls every file under
  that folder even for one test file. The guard never registers it and says
  to put the test file in the worktree instead.
- **A refusal leads with what tripped it**: ``Nothing ran: `npx vitest run a b
  c d` is a whole run, as it names 4 folders``. A refused line that held more
  than the run (an edit, a push) names the rest in that first sentence,
  ``Nothing on this line ran, `sed -i …` included``, a heredoc by its first line,
  an edit inside a `sh -c` as one in a subshell. What stood before the run,
  with the `cd` that set its folder, is asked for in a call of its own first;
  what stood after it (`pnpm check && git push`) only once the job has ended,
  behind that same `cd`, in the `( … )` it was written in: a `cd` inside a
  `( … )` or `sh -c` moves nothing past where that closes, in the line handed
  back too: `(cd web && sed -i … x.ts) && pnpm test` hands back `pnpm test`, and
  `(cd web && pnpm test) && pnpm lint` keeps its brackets, as does the edit asked
  for first (`(cd web && sed -i … x.ts)`), or its call would leave the session in web.
  A bracket inside quotes (`sed -i "s/a)/b/"`) opens or closes no subshell.
  A heredoc's body is text, never a run: `cat > notes.md <<'EOF'` holding
  `pnpm test` trips nothing; one fed to `bash <<'EOF'` is read as its script, a
  heredoc nested in it text again. The opener is never handed back to run first:
  without its body, `cat > notes.md <<'EOF'` would write an empty file. After the
  run it is, said to run with its body, so a commit waits for the check; a
  `bash <<'EOF'` opener is not, as its script is handed back already and would run
  twice. A `<<` whose closing word is on no later line of its own
  (`git commit -m "a << b"`) opens none.
  A `cd` behind a wrapper's bracket is handed back from its verb on, its bracket
  written by the subshell: `time (cd web && pnpm test)` is `cd web && pnpm test`.
  A pipe to `tail` reads the run's output and is not named. The edit never runs with
  only the check refused: the hook answers for the whole call
  (jobs-decision-13).
- **`job run` takes any command that ends** (jobs-decision-16): one of checks
  the queue knows and the `cd` before them is allowed with no auto mode
  verdict, the `--jobs` guard answering allow (`job-approval.ts`) when the
  command is one single-quoted word, as bash expands an unquoted glob; any other
  (an index build, `pnpm check && git push`) is left to auto mode's
  review of the call, which reads the quoted command. Approved, it runs in the
  queue under its slots and memory; denied, it is what running it directly
  would have been. A light check of no kind the queue knows (`python3
  tech_news.py --check`) still runs in the agent's own call.
- **A subagent is told the queue as it starts**: the `--jobs` entry also hears
  `SubagentStart` and adds the heavy-run line, with `job run --wait`, to the
  subagent's context, as a worker's own prompt never reaches it (review and
  fix agents of a review loop included).
- **Only a project with a check the queue knows is told the queue**
  (`known-checks.ts`): a `package.json`, `Cargo.toml`, `go.mod`, Maven or
  Gradle file, pytest setting or requirement or compose file at the top or one folder down.
  Elsewhere main, workers, the review and subagents are told their checks run
  in their own call (jobs-decision-14).
- **A lone whole run is registered by the guard itself**: when the refused
  line is the run and the checks beside it, and nothing else (`pnpm check`,
  `cd web && pnpm test`, `npx tsc && npx eslint a.ts`), the
  guard sends it to the queue as `job run` would and refuses with the app's
  `registered jN` answer, so the agent only ends its turn (jobs-decision-11).
  A line with an edit, a pipe or a redirect, a workflow subagent's call, or one
  the app refuses keeps the plain refusal.
- **A refused registration and a job the app failed** (never started, stopped
  at the ceiling, lost with the pane host) are recorded in the friction log by
  `job-queue.ts`, as `job-refused` and `job-failed` (docs/friction).
- **`dashboard job run -- '<command>'`** (or the `job_run` tool) registers the
  command with the folder and the environment of the call that ran it, but a
  temporary folder of its own, removed when it ends (command-decision-15), and
  answers at once with the job's id and place. The agent ends its turn. The same
  command again in the same folder answers the job already registered
  (jobs-decision-5). It runs unjudged only checks it knows and the `cd` before
  them (jobs-decision-6, jobs-decision-16): a whole run, or a targeted one of a
  runner, linter or script, alone or beside a whole one (`vitest related --run`
  and 60 files) (jobs-decision-14), with a `VAR=value` before the program but
  never `NODE_OPTIONS` but a heap (jobs-decision-8); one that sets only a heap
  is dropped. Anything else waits on auto mode's verdict.
  A `cd`, before the first run, to a folder that is not there is tried from the
  worktree's top, where the job then starts, and refused when not there either
  (jobs-decision-9). The check
  routes work and is no security boundary: a run that gets past it has only the rights the agent had
  (jobs-decision-7).
- **The queue starts a job** while fewer than `jobs.slots` (2) run, a heavy run
  outside the queue counting as one, and, once something runs, only while the
  1-minute load is under `jobs.loadPerCore` (1) per core and
  `jobs.memoryGigabytes` (6) of memory is available (jobs-decision-2). One job
  runs in a worktree at a time. It looks again on every change and every five
  seconds, and never gives up on a job. A look reads `/proc` 50 processes at a
  time, so the app goes on meanwhile; `job list` and the queues screen show why
  a job waits as the last look found it.
- **A job runs as a headless pane** of the pane host, in a `job` scope under
  `jobs.slice`, so it outlives the agent's turn, its pane and an app restart
  (jobs-decision-3). Its output goes to `<userData>/jobs/<id>.log`.
- **When it ends**, ``job <id> `<command>` in <folder>: exit N after 4m12s``,
  its last 30 lines, the log's path and ``job <id>: exit N after 4m12s`` again
  as its last line (jobs-decision-15) are typed into the pane that registered
  it, as `pane send` types (jobs-decision-4). A run that did not pass leads with
  a `Failed:` block read from its log (`job-failures.ts`): the test files its
  FAIL lines name, once each, the count and first 8 of tsc's `error TS` lines and of
  eslint's errors, matched as `pnpm check` matches its reasons
  (`src/shared/jobs/failure-matchers.mjs`). Once that pane is another agent's, or has none, the
  project's main is told instead. A worker that ended its turn on a job is
  paused, not stopped: main is told nothing of it.
- **`job run --wait`** is a workflow subagent's way (jobs-decision-10): it
  registers or joins the job, then holds the call until the job ends and prints
  the result there, never typed into the pane, whose session is the worker's.
  Past 9 minutes it answers that the job is still going; the same line again
  joins and waits on. The guard names it when the hook input carries
  `agent_id`, a subagent's call, and so do the main's and every worker's
  prompt, for the subagents they start. The guard refuses it piped or in the
  background, and refuses a subagent the `job_run` tool, naming the wait
  (`job-wait-guard.ts`, jobs-decision-15).
- **A job must end.** `job run` refuses a dev server, a watcher or `docker compose up` without `-d`,
  and a job still running after `jobs.ceilingMinutes` (60) is stopped, its scope with it, and told
  as stopped at the ceiling (jobs-decision-6).
- **`job list`** prints what runs, what is queued with why each waits, the last
  20 done, and any that failed in the last hour besides (the manager's Needs you
  lists those); **`job cancel <id>`** withdraws a queued job or stops a running
  one, from any pane of the project it was registered in. The manager's queues
  section (docs/manager) lists the same, the newest five done, and opens a
  job's log; its D cancels any project's job.
- The settings screen's **Jobs** rows set the four figures; the file's `jobs`
  section holds them (`slots`, `loadPerCore`, `memoryGigabytes`, `ceilingMinutes`).

Off Linux the same queue runs, unscoped: no cgroups on a mac, and Windows has no
scope the app starts. There the guard and the queue are the only limit. A
Windows machine needs Git's `sh` on its `PATH` to run a job, as Claude Code's
own Bash does.

### A job from the sandbox

An agent of the runner registers a job as any session does
([over its line](../command/README.md#from-the-sandbox)), and its result comes back into its
conversation. The command itself runs in a sandbox like the agent's, made again from what the
session was started with, so a job is no way out (jobs-decision-17). For the agent that means:

- The job writes where the agent may, and the same is hidden from it.
- Its environment is the session's. A variable the agent set in its own shell is not in it: it goes
  in the command (`job run -- 'CI=1 pnpm test'`).
- git and `gh` have no sign-in in a job, as there is no [door](../sandbox/README.md#the-door) in it.
- What makes that sandbox runs outside it, so it starts in the app's own folder and on a `node` no
  agent can write. With no such `node` the job does not start, and says so.
- It is the session's own: another agent, or a new conversation in the same pane, cannot stop it.

## Files

- `src/main/runner/job-sandbox.ts`, `sandboxed-job.ts`: the sandbox of an agent's job, and the
  program that starts it, tested in a real one.
- `src/main/jobs/jobs.ts`: what the queue decides — which job a registration
  is, the gate, the next start and why each other waits, and what `job list`
  and a result say. Tested beside it.
- `src/main/actions/job/job-queue.ts`: the queue itself — `job.run`,
  `job.list`, `job.cancel`, the drain, the hand-off of a result, and what a
  restart picks up. Tested beside it.
- `src/main/jobs/job-runner.ts`: the queue on main's pieces: the pane host, the
  scopes, the prompts.
- `src/main/jobs/job-command.ts`: the wrapper a job's shell runs, its pane host
  key, its log and exit file.
- `src/main/jobs/job-gate.ts`: what the gate reads of the machine, and the heavy
  runs outside the queue.
- `src/main/jobs/job-store.ts`: `jobs.json` in the user data, written private.
- `src/main/jobs/job-cli.ts`, `job-program.ts`, `job-requests.ts`: the `job`
  command, its program and its door on the session socket.
- `src/main/workflow/heavy-runs.ts`: what a heavy run is (`runsHeavy`, the one
  predicate) and the guard's refusal; `guard-program.ts` sends a lone run to
  the queue itself.
- `src/main/workflow/job-approval.ts`: which `job run` calls the `--jobs` guard
  allows unjudged. Tested beside it.
- `src/shared/settings/job-settings.ts`: the `jobs` settings.
- `src/shared/jobs/listed-job.ts`: a job as `job list` reads it, for the
  manager's queues section.
- `src/main/processes/process-table.ts`: the machine's processes off `/proc`,
  for the guards and the gate.

## Acceptance scenarios

- A worker runs `pnpm check` in its Bash: refused, and the guard has
  registered it: `registered job j4, queued 2nd, waiting: all 2 slots taken:
  j2, j3`. It ends its turn. Main hears nothing. Minutes later
  ``job j4 `pnpm check` ... exit 0 after 3m40s`` is typed into it and it goes on.
- Two workers in one folder register `pnpm check`: both get `j4`, both are
  told when it ends.
- The app is quit while `j4` runs: the job goes on in the pane host. At the next
  launch it is picked up, or, if it ended meanwhile, its exit file is read and
  the worker told.
- The worker's pane is released while its job waits: the result goes to the
  project's main, naming the pane it was for.
- A user's own terminal runs `pnpm test`: the queue counts it as one slot taken.

## Open questions

- A project script that wraps a check under another name (`verify`, `ci`) is
  not read as heavy: the guard lets it through and the gate does not count it.
- Hand check only: the result typed into a terminal worker and a Claude screen
  (drawn there as the job's card, docs/chat),
  a job kept through a real restart, `jobs.slice` written on a machine that has
  none.
