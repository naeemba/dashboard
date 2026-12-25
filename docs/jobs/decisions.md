# Jobs: decisions

Settled questions. Read the entry before re-litigating it.

## jobs-decision-1: A heavy run is refused in an agent's call and sent to the queue

Agreed with the user on 2026-11-30, from research d3662716. Agents ignored the
written rule (the 2.62.0 retro: project briefs beat the dashboard's), so the
guard holds it: `board guard --jobs`, the entry only the settings the app gives
its sessions carry (board-guard.ts), refuses a Bash call that starts a heavy run
and names the `job run` line with the command quoted whole. Refused, never
rewritten: a rewritten call leaves auto mode with no verdict on what runs.

It replaces the heavy-run wait (workflow-decision-14), which held a call nine
minutes and then let every waiter start at once, and the one-test-run-per-
worktree refusal (workflow-decision-12), which a queue with one job per worktree
covers. Both are deleted. A session of your own, outside the app, carries only
the user's `board guard` entry and runs its checks itself: there is no pane to
type its result into.

A heavy run is `runsHeavy` in `workflow/heavy-runs.ts`, the one predicate the
guard refuses by and the gate counts by: a package manager's `test`, `check`,
`build`, `typecheck`, `lint` or `test:*`/`build:*`/`lint:*` script with nothing
named after it, a test runner with nothing named, `tsc`, a bundler's build,
`eslint .` and `biome check`, `playwright test`, `docker compose build` and `up
--build` with no option before `compose` and no `--push`, `mvn` and `gradle`
given only build goals (`test`, `verify`, `build`, `lint`, with a task path or
variant such as `:app:test` or `testDebugUnitTest`, and to Maven at most one
prefix, never a `group:plugin:goal`; not `deploy` or `publish`), `cargo
test|build|check` and `go test ./...`. A run naming files, a filter or one
folder is the rerun that tells a failure from load and stays in the call, as do
watch mode and `--version`. Two folders or more were most of a suite and heavy
from 2026-12-01 to 2026-12-07; jobs-decision-13 lets up to three through. A
package manager's workspace or folder option and its value (`npm -w
crm-backend`, `pnpm --filter web`, `--dir`, `--prefix`, `--cwd`, yarn's
`workspace crm-backend`) name where the script runs, not what it runs, so `npm
run type-check -w crm-backend` and `pnpm --filter web exec tsc` are heavy too,
as is `pnpm run --filter web test`: every manager reads its options up to the
script name, past `run` too. Past the script name only npm still reads its own
options, until `--`; pnpm, yarn and bun hand them to the script, so `pnpm test
-- --dir src/a` is one folder.

The pane's scope is no wall: a process in it can start an uncapped scope with
`systemd-run --user`, or write its pid into another cgroup's `cgroup.procs`
(tested in the research). So the guard refuses both too. Agents ignore briefs;
they do not attack cgroups.

## jobs-decision-2: Two slots, and a further job only while the machine has room

`jobs.slots` 2, `jobs.loadPerCore` 1, `jobs.memoryGigabytes` 6, measured on
2026-11-30 on the user's 16 cores and 31G: new-crm's tsc held 3.6G at 148% CPU,
and the worst agent scope peaked at 6.4G, so two at once leave the desktop and
the agents room, and 6G available leaves room for one more tsc.

A heavy run outside the queue (your own terminal, a pre-commit hook's tsc)
takes a slot as a job does, read off `/proc` by `runsHeavy`, one per process
tree, a vitest watching on a terminal left out.

The load and memory hold only once something runs. With nothing running, what
loads the machine is no run of the queue's, and a queue that waited on it could
wait for good, while the one-minute load lags a finished job by a minute
besides. The queue never gives up: what replaced a nine-minute wait must not
end in every job starting at once.

## jobs-decision-3: A job is a headless pane of the pane host, in its own scope

The pane host already outlives the app, keeps its shells, reports their exit,
and is taken back at launch, on all three platforms (panes-decision-1), so a job
there survives its agent's turn, its pane and an app restart with no new host.
Main owns the queue and the gate; the host only runs. A job's key names a folder
no project has (`dashboard-jobs`), so no page adopts it.

The shell writes the command's output to `<userData>/jobs/<id>.log` and its exit
code to `<id>.exit` beside it: the host tells nobody of an exit while no app is
connected, so a job that ended over a restart is read back from the file. The
command runs in the asking call's own shell (its `SHELL`), folder and whole
environment, so the node, pnpm and PATH it ran with are the job's.

On Linux it runs in `job-<project>-<id>-<random>.scope` under `jobs.slice`:
`CPUWeight=50` (more than the agents' 30: an agent waits on it),
`MemoryMax=12G` for all of them, and per job `MemoryMax=10G`,
`MemorySwapMax=0`, `OOMPolicy=continue`: no high mark and no swap, so a job over
its share is killed rather than swapped while every pane waits on the disk
(processes-decision-11).

## jobs-decision-4: The result is typed into the asking session, a pause it wakes from

When a job ends its result goes in by the path `pane send` takes, which wakes an
idle session: a Claude screen's next prompt, typed into a terminal agent, or
main's queue for a main. Once the pane stopped being the agent that asked
(closed, released or run again) or has no agent left, the project's main is told
instead, naming the pane.

A worker that ended its turn on a job it registered is paused on it, as one
waiting on its own `pr wait` is (workers-decision-15): its stop counts each job
as a background task the app wakes it from, so main gets no notice that it
stopped, however long the job waits. Unlike a CI wait it keeps its slot in the pane pool:
a job's result is typed straight in, with no step that asks the pool for the slot again, so jobs
ending together never wake more workers than the cap.

## jobs-decision-5: One job per worktree, and the same command joins

The worktree is the repository top of the job's folder. A second registration
of the same command in the same folder, queued or running, answers the job
already registered and adds its pane to those told; a different command, or the
same one in another folder of the worktree (a monorepo's package), waits until
the worktree's job ends. Two runs in one worktree fight over its build output and
its caches, which is what the per-worktree refusal (workflow-decision-12)
stopped.

## jobs-decision-6: A job ends: a never-ending run is refused, and a run past an hour stopped

Its refusal of a run that is no check was replaced on 2026-12-19 by jobs-decision-16: such a run is
taken, and its call is left to auto mode rather than allowed unjudged.

Asked by main on 2026-11-30, in the same pull request. A dev server, a watcher or a `docker compose
up` without `-d` registered as a job would hold one of the machine's slots for good, and every other
pane's checks behind it. `job run` refuses one (`startsForever` in `workflow/heavy-runs.ts`,
beside `runsHeavy`: a package manager's `dev`, `start`, `serve`, `preview` or `watch` script, a
bundler bare or serving, `--watch`), naming it, and sends it to the background of the agent's own
call.

It refuses a run that is not heavy too, and anything beside one but the `cd`s before it: a redirect,
a `$( )`, `sudo`, `env` or a `NODE_OPTIONS=` assignment (`NODE_OPTIONS=--import=…` loads code into
every node the check starts; any other `VAR=` is jobs-decision-8's), a flag before the program that
runs or fetches code (`--eval`, `npx --package=…`) or gives a value other than a number
(`--inspect=0.0.0.0:9229`), or a flag anywhere naming a config, a code file or a flag of its own
(`--config=…`, `--node-options=--require=…`) (`onlyChecks`). A program's other flags stay (`tsc
-p tsconfig.app.json`, `go test -race`): refusing them sent a worker to drop the flag that picked
what to check. pnpm's `-r` is `--recursive` and stays (`pnpm run -r test`); bun's is `--preload`.
The `job` command is allowed with no auto mode verdict (dispatch.ts) and the guards read only the
outer line, so `job run -- 'pnpm check && git push --force origin main'` would have pushed minutes
later with nobody judging it. Leaving `job run` to the classifier instead would leave a worker,
denied rather than asked, no way to run its checks. The guard hands back only the heavy part of a
compound line (`heavyPart`), and when the door would refuse even that, names what to drop rather
than a line that is refused again. A check wrapped under a name `runsHeavy` misses, `pnpm verify`,
runs in the agent's own call, which the guard lets through; that gap is the pane box's to backstop
(card 9663b614).

Anything else that never ends, a hang or a server under a script name no rule reads, is stopped at
`jobs.ceilingMinutes` (60) from its start, its scope with it, and told as `stopped at the ceiling`.
The ceiling runs from the job's own start, so a job a restart kept keeps its own. The longest whole
suite measured on 2026-11-30 ran minutes, not tens of them.


## jobs-decision-7: The heavy-run check routes work, it is not a security boundary

Decided by the user on 2026-11-30, when #497's review rounds kept finding flags that get past
`onlyChecks` and `runsHeavy` (`mvn group:plugin:goal`, `npx` with a package from a URL,
`pnpm --registry=…`, a setup file with no `.js` ending). The check exists to send a machine's heavy
runs to the queue a few at a time. It does not decide what an agent may run: the agent already has
an unrestricted Bash, so a command that gets past the check runs, as a job, with the same rights it
had in the agent's own call. The pane box (card 9663b614) is what bounds what an agent can do.

So a way past the check is not a bug. A review finds one when the check sends a run that is plainly
heavy to the agent's own call, or refuses one that should go to the queue; never when a crafted
command could carry code into a job. A list of allowed flags for each program was turned down for
the same reason: it would refuse ordinary checks to close a hole that is not there.


## jobs-decision-8: A plain `VAR=value` is taken, `NODE_OPTIONS` named, a missing folder refused

Decided on 2026-12-01, from the 2.64.0 retro: 13 registrations refused in a day, each registered
again. Nine carried `NODE_OPTIONS=--max-old-space-size=N`, a habit from before the scope set the
heap (processes-decision-10); the refusal never said so, so each agent guessed at the fix.
`NODE_OPTIONS=` stays refused, by name, and the refusal (`JOB_HOLDS`, which the guard and the door
both print) names the flag each job's scope already sets on Linux (`JOB_HEAP_FLAG`, 6144M of 10G;
off Linux a job runs unscoped) and the way to set a heap by hand, before the program's `.js` file:
`node --max-old-space-size=N node_modules/typescript/bin/tsc` (a bin name such as `tsc` is read as a
file in the job's folder, and pnpm's `node_modules/.bin/tsc` is a shell script). Accepting the flag
and dropping it was turned down (and later taken, in jobs-decision-9): the door would rewrite the
command, which the guard never does (jobs-decision-1), and a second rule beside `onlyChecks`
would decide the same words. Any other `VAR=value` before the program is taken (`BUILD_PATH=/tmp/x
npm run build -w frontend` was refused, and a build that needs one had no way through the queue),
when its value is no flag and names no code, as a flag's value is read; the check is no security
boundary (jobs-decision-7). A `VAR=` after the program is still refused.

A `cd` to a folder that is not there, from the folder the job was registered in, is refused at
registration (`missingFolder`): `cd backend && npm run type-check` registered from inside `backend`
ran 0s and ended exit 1 with `no such file or directory`, a slot and a turn spent to learn it. Only
the `cd`s before the line's first run are read, since a build may make the folder a later `cd`
reaches (`pnpm build && cd dist && pnpm test`), and reading stops at a `cd` to a `$VAR` or through
`-`. `type-check:backend`, a script name with a colon after a
typecheck, was not read as heavy and the door refused it; every heavy script name now takes a
`:suffix`, as `test:` and `build:` already did. The guard's refusal of a heavy run in a longer line
says the rest of the line did not run either, so an edit chained before it (`sed -i … && npx tsc`)
is run again rather than taken as done.

## jobs-decision-9: A `NODE_OPTIONS` heap is dropped, and a `cd` tried from the worktree's top

Decided on 2026-12-03, from research 5ba68c32 (51 sessions after 2.66.0). Naming the heap in the
refusal (jobs-decision-8) did not stop it: 4 of 8 refusals still carried
`NODE_OPTIONS=--max-old-space-size=N`, set before the program or exported ahead of the line. A
`NODE_OPTIONS` that sets only a heap is now taken and dropped (`withoutHeap` in
`workflow/heavy-runs.ts`), by the door before it reads the line and by the guard in the line it
hands back, so the job runs with the scope's own heap, which fits it where a bigger one is killed by
it. This reverses jobs-decision-8's refusal of the drop: the rewrite shows, as the registered job
and its result name the command without it, and `onlyChecks` alone still decides what the line
may hold, any other `NODE_OPTIONS` included. Off Linux, where a job runs unscoped, the dropped heap
is not replaced; `node --max-old-space-size=N <program>.js` still sets one.

A `cd` that finds no folder from where the job was registered is tried from the top of its worktree,
and the job starts there when every folder is found: 3 jobs registered `cd backend` from
`<worktree>/backoffice` and were refused, the line written from the top. Refused only when neither
finds it, and the refusal names both.

## jobs-decision-10: A workflow subagent waits on its job in its call

Decided on 2026-12-03, from research 68d3fd2f. A workflow subagent cannot end its turn and be woken
by a job's result: its turn's end returns to the worker that started it, and the result is typed
into that worker's session. So a review loop's subagent polled `until job list | grep ...; sleep 5`,
which the refusal forbids. `job run --wait` holds the call open on the session socket until the job
ends and answers with the same result text a pane is sent; the waiting process holds no memory worth
naming in the agent's scope. A pane whose only registration is a wait is not typed into and not
counted as waiting on the job (`waitingFor`): the worker never asked, and a result it never asked
for would wake it mid-loop. The pane's own registration of the same job turns typing back on.

The call answers by 9 minutes, under the Bash tool's 10-minute ceiling, saying the job is still
going; the same line again joins the job, so nothing reruns. One that ended between the cap's answer
and the line again answers with that job's result, once, if it ended within 5 minutes: later, the
code may have changed, so the line runs anew. A waiting command killed before then
loses only its answer: the job runs on and `job list` names its log. The waiting mark is dropped
when jobs.json is read, so after an app restart, which cut every waiting call, the result is typed
in as for any asker. Releasing the pane marks a wait's asker gone like any other. The `job_run`
tool takes no wait: a tool call has its own timeout, and the guard names the command.

## jobs-decision-11: The guard registers a lone whole run itself

Decided on 2026-12-03, from the 2.66 sweep (research 5ba68c32): 8 of 33 refusals were a line that
was the whole run and nothing else, and each cost the agent a turn retyping it as `job run`. The
guard now sends that line to the app itself, over the session socket with the pane's own words
(`jobRequestWords`, which `job run` sends too), and refuses with the app's `registered jN` answer.
The call is still refused and never rewritten (jobs-decision-1): the job is the queue's, as one the
agent registered.

So the hook is async and reaches the app, never starting one. It registers only a line that is the
run and its `cd`s with nothing else, a dropped heap aside (`loneHeavyRun`): an edit before the run
(`sed -i … && pnpm test`) registered alone would test the code before the edit, and a pipe to
`tail` or a redirect is left to the plain refusal too. A workflow subagent is never registered for:
the hook cannot hold its call, and its result would be typed into the worker that started it
(jobs-decision-10). Outside a pane, or when the app refuses (a `cd` to no folder), the plain
refusal stands, with the app's reason when it gave one. The job runs with the hook's environment,
the Claude process's, not the Bash call's: the pane started both.

## jobs-decision-12: A runner fed by a loop's variable is refused, asking for the files on one line

Decided on 2026-12-06, from a day of new-crm: 13 of 214 direct runs were `for f in …; do npx vitest
run $f; done`. A loop is not counted heavy by what it runs, since each `vitest run a.test.ts` is
the targeted run the guard lets through, and the queue's gate sees only that argv. Nor can the queue
take it: a job holds no loop. So it is read as xargs is (`feedsHeavyRun`): the runner's targets are
in a variable no line names, without them it is the whole run, and a loop starts the runner once per
file, or over a glob runs the whole suite. The refusal says the narrowing that is fine: the files
named on one line, a filter, or one folder, all of which run in the call. A variable that is no
target of a whole run (`--reporter=$R` beside a file) is not read.

The variable is read from the `$` and the word before it, not from the loop, so it misses both
ways: a loop with a flag before its variable (`npx vitest run --silent $f`) is let through, read
as that flag's value, and one file in a variable no loop sets (`npx vitest run "$TEST_FILE"`) is
refused as a loop. Reading the loop's own variable (`for NAME in`, `while read NAME`) would fix
both.

The same day the wrapper reader every guard shares read past a compound command's keyword (`do`,
`then`, `if`): `for f in a b; do pnpm test; done` had run in the call unread.

## jobs-decision-13: Up to three folders are targeted, a literal variable is read, and the refusal names what tripped it

Decided on 2026-12-07, from the sessions on 2.69.1 and 2.70.0: about 25 of 32 heavy-run refusals
held no whole suite, only vitest or eslint over two or three folders an edit touched (`npx vitest
run lib/payees lib/balance`). None of the ten in the ledger project led to `job run`: the agent ran
the same folders as two or three calls side by side, more load than the one refused. So a run
naming files, a filter, or up to `MOST_FOLDERS` (3) folders is targeted, whatever the mix; four or
more is most of a suite. Three, not two, because 3 folders was the next most common shape and a
folder an edit touches is small. A target that is the project's root or a source root (`.`, `./`,
`/`, `src/`, `./features`, a bare `src`, `lib`, `app`, `apps`, `packages`, `test`, `tests`) is the
whole run however few are named; the value of `--root`, `-r`, `--rootDir` or `--rootdir` names
where the runner starts, not a target, in any spelling (`--root .`, `--root web`). A bare source
root after a flag that takes a value (`-k`, `-m`, `-t`, `-g`, `--grep`, `--project`,
`--testNamePattern`, `--selectProjects`) is that value (`pytest -k test tests/test_a.py`), so it
reads as a filter; after any other flag (`eslint --fix src`, `pytest -x tests`) it is the source
root. The worktree's root given as an absolute path still reads as one folder.

A plain `NAME=literal` that is a command of its own on the line is substituted into what follows
it before the line is judged: `T=…/AllReviewsDialog.racecheck.test.tsx && … && vitest run $T` was
refused as a loop, and the agent rewrote a 60-line heredoc to get past it. One set by `$( )`, one
before the run's own program (`T=a vitest run $T`, which the shell expands before it assigns), and
one used before it is set stay variables, read as jobs-decision-12 reads them. So does one past
the next `NAME=` for the same name, which gets that value instead, and one inside single quotes
unless the assignment is exported: a child shell (`bash -c 'vitest run $T'`) holds no other.

The refusal opens with what tripped it (`` `<run>` is a whole run, as it names 4 folders ``), read
from the same predicate (`heavyReason`), and hands back the line to queue with the variables
substituted. An edit chained before the check is not run with only the check refused: a
PreToolUse hook answers for the whole call, and a rewrite of the call leaves auto mode with no
verdict on what runs (jobs-decision-1). So the first sentence names the rest of the line as not
run (`Nothing on this line ran, \`sed -i …\` included`), since 16 of the 32 lost an edit while the
refusal said only "the rest of it". The rest is split at the line's first heavy run: what stood
before it runs first in a call of its own, and what stood after it (`pnpm check && git push`) only
once the job has ended, or the push would go out unchecked. The rule every session and subagent is
given (`LIGHT_RUNS`) says the same.

## jobs-decision-14: job run takes a targeted run it knows, and a project with no known check is told so

Its refusal of a line beside a targeted run, and its answer to a command of no kind the queue knows,
were replaced on 2026-12-19 by jobs-decision-16.

Asked by the retro of 2026-12-06 to 2026-12-07, from the session logs and the friction log. Three
refusals ran in circles. `npx tsc --noEmit -p . && npx eslint features/budgets/BudgetsView.test.tsx`
was refused four times in 71 s, by the guard and then three times by job run (one an identical
retry), as part of it was targeted: 7 such refusals came in 4 sequences in one project. `vitest
related --run` with 60 files was refused by job run as no whole run, then ran 90 s in the agent's
own call, twice. And in a Python project whose only check is `python3 tech_news.py --check`, half a
second, 14 review subagents sent it to job run because the SubagentStart text said a whole check
never runs in their own call; each was told about targeted runs, which it was not.

So a job may hold any check the queue knows (`runsCheck` beside `runsHeavy` in
`workflow/heavy-runs.ts`): a whole run, or a runner, linter or script given what to run, which the
same words naming the project's root as well would make whole. A targeted run the agent chose to
queue is taken alone or beside a whole one; anything else beside it is refused as before, as the
door runs unjudged (jobs-decision-6). The guard hands back such a line whole, and registers it
itself as it does a lone run (jobs-decision-11), rather than asking for the targeted part after the
job. A line with no check the queue knows is answered as that, `` `python3 tech_news.py --check` is
not a whole suite, build, typecheck or lint the job queue knows … run it in your own call ``, not
with the targeted-run wording.

The queue's rule (the main's and every worker's prompt, the review's, and the SubagentStart text) is
given only in a project with a check the queue knows (`jobs/known-checks.ts`): a `package.json`,
`Cargo.toml`, `go.mod`, Maven or Gradle file, a pytest setting or requirement or a compose file in
the project's folder or one folder down. A project with none is told its checks run in the agent's
own call. A `cargo test name`, `go test ./pkg` or `gradle test --tests X` reads as no check, as
before: it runs in the agent's call, which is where a targeted run belongs.

## jobs-decision-15: A wait's answer ends on its verdict, and the guard keeps it whole

Decided on 2026-12-08, from the retro of the sessions on 2.69.1 and 2.70.0. Review subagents piped
`job run --wait` through `tail` in 4 of 9 calls; in 2 the first line, how the job ended, was cut,
and both reported the checks passing from the end of the log. A failing job whose last lines look
clean would read as a pass. So a job's result says how it ended as its last line too,
`job j893: exit 0 after 4m12s`, and the `--jobs` guard refuses `job run --wait` with a pipe after
it, or run in the background, where two fixers had to read the task's output file. The answer is
already bounded to the log's last 30 lines, so a pipe after it buys nothing.

A workflow subagent that called the `job_run` tool was told to end its turn, which returns to the
worker instead of waiting, and the result woke that worker for a turn it never asked for. The
`--jobs` entry hears the tool too and refuses it when the hook input carries `agent_id`, naming the
wait in Bash; a worker or main still has the tool. A wait in the tool was not taken: a tool call has
its own timeout (jobs-decision-10). The main's and every worker's prompt name the wait for the
subagents they start.

## jobs-decision-16: job run takes any command that ends; auto mode judges one no check

Decided by the user on 2026-12-19. Main ran `codegraph index` for new-crm in its own Bash call, as
job run refused it as no check it knew; the kernel killed it at main's 4G scope cap (3.3G) and the
index was left truncated. A heavy one-off command had no door but the agent's own capped call.

The refusal stood because the `job` command was allowed with no auto mode verdict
(jobs-decision-6): the queue must not run an arbitrary line minutes later with nobody judging it. So
the verdict moved from the door to the call. The `Bash(node "$DASHBOARD_COMMAND" job *)` allow rule
and the `job_run` tool's are gone; `job list` and `job cancel` keep theirs. The `--jobs` guard
answers allow for a lone `node "$DASHBOARD_COMMAND" job run` line, or the `job_run` tool, whose
command is checks the queue knows and their cd (`onlyChecks`, `workflow/job-approval.ts`), when no
other guard refuses it. Any other registration gets no answer, so auto mode's review of the call,
which reads the quoted command, decides it as it would the command run directly; the queue then
takes it, under its slots and `jobs.memoryGigabytes`. A run that never ends is still refused
(jobs-decision-6).

A rule cannot do the hook's part: an allow rule matches a prefix, never the quoted command, and
skips the classifier, so with no hook answer `codegraph index .` would run unjudged. Keeping the
rule and taking any command at the door was the refusal's own reason not to. A known check
registered with a second command on the line, a redirect or a `$( )` outside its quotes is judged
too, as the allow must cover nothing but the registration. So is one not passed as a single
single-quoted word after the flags (`job run -- npx eslint src/*.ts`, `job run -- 'pnpm check '*`):
bash expands its glob, `job` joins the file names into the line `sh -c` runs, and a file named
`x;curl …|sh;.ts` would run unjudged.

## jobs-decision-17: An agent's job runs in a sandbox like its own

2026-12-25. The queue starts a job outside, in the pane host, with the environment of the shell
that asked. For an agent in the sandbox that is a way out: `job run -- 'cat ~/.ssh/id_ed25519'`
would answer with the key.

- The sandbox is made again from the stored session, never from the request, and the session's own
  environment is used. What the agent says of its environment is not read: a `LD_PRELOAD` there
  would run in the program that makes the sandbox.
- The job stays in the queue, the pane host and its scope, so the cap, the log and a restart are one
  path for every job. Running it inside the agent's own sandbox was the other way. It ends with the
  agent, and a long suite would be lost at each end of a session.
- There is no door for git and `gh` in it. The door belongs to the runner and to one session's
  process. The agent pushes by itself, after the job.
- What the sandbox needs waits in a file that only the person can read, removed as the job starts,
  since it has the session's environment.
