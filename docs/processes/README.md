# Processes

Which systemd scope each process the app starts runs in, so the kernel, the OOM
killer and `systemd-cgtop` can tell one agent from another. Linux only; on a
mac, on Windows, or on a Linux machine without a user manager everything runs
as it did before.

## What it does

The user's measurement on 2026-11-09, with about 20 sessions open: RAM at
27 of 31Gi, swap at 15.4 of 16Gi, the desktop stalled on memory 10-15% of the
time and one two-minute freeze. Every agent and everything it started (claude,
node, vitest, jest, tsc, next) ran in the one scope the desktop launched
Dashboard into, 15.4G of RAM with no caps, so a 12G jest run swapped the whole
desktop and nothing could say which session it was.

Now every pane's shell and every Claude the Agent SDK starts gets a scope of
its own:

- An agent's pane (Claude Code run as the pane's command, as pane.dispatch's
  terminal half starts it) runs in `agent-<project>-<pane>-<random>.scope` under
  `agents.slice`, with its own `MemoryMax=4G` and `TasksMax=1024`,
  settings.json's `agents` under the project's own in projects.yaml
  (processes-decision-1), `MemorySwapMax=0` and no `MemoryHigh`
  (processes-decision-11), and `OOMPolicy=continue` (processes-decision-7). No
  CPU quota (processes-decision-9).
- A Claude screen's session, a page's main or a worker screen, runs in
  `agent-<session name>-<random>.scope` under `agents.slice` with the same caps,
  its project's:
  `agent-main-dashboard-k4f2.scope` for dashboard's main, the worker's own name
  for a worker screen. Main picks the scope when the session starts and the
  SDK's spawn runs the CLI through it, in the app or in the screen host
  (processes-decision-5). A session that fails ends with the last of the CLI's
  stderr (or systemd-run's refusal) in its error, as an unscoped one does.
  A main's scope never outlives the app: it is bound to the app's own unit and
  stopped at quit, and a launch stops what an earlier one left before any main
  starts (processes-decision-6).
- A job of the job queue (docs/jobs) runs in
  `job-<project>-<id>-<random>.scope` under `jobs.slice`, with `MemoryMax=10G`
  and `OOMPolicy=continue` of its own (jobs-decision-3), and no swap either.
- Every other pane, the user's own shells and the editor, and the plain shell
  under a Claude screen, runs in `pane-<project>-<pane>-<random>.scope` under
  `panes.slice`, uncapped.

Everything a pane's shell starts stays in its scope: `systemd-run --scope`
keeps the shell a child of the pane host, so the pty works as before, and a
test runner or a detached dev server an agent starts is counted against that
agent. Dashboard's main process, its window and the pane and screen hosts stay
where the desktop put them.

`systemd-cgls --user` shows it:

    agents.slice
    ├─agent-dashboard-2-k4f2.scope
    └─agent-shop-1-9xq0.scope
    panes.slice
    ├─pane-dashboard-0-a1b2.scope
    └─pane-dashboard-6-ohux.scope

The scope's full name is kept for each pane (`scopeUnits` in `pane-shells.ts`)
and travels with a shell the pane host keeps through a restart, so whatever
stops or reads a scope later finds it again. A session's unit is kept on its
record in `chat-sessions.ts`. For a worker screen's session that is the unit the
screen host answers with: the host keeps each session's unit and sends it in
the list of sessions it kept, so a session taken up after a restart is known by
the scope it started in, not the new one main asked for (`unit` on
`KeptSession`). A host from an older build sends none, and that session's unit
is unknown. Each worker screen's unit is also kept for its pane (`screenUnits`
in `pane-shells.ts`) after the session ends, until the pane closes. One the host
kept through a restart is recorded as its pane comes back, before the session is
taken up, so a close in between still stops it.

### Memory readout

Every five seconds main reads `memory.current` of every scope recorded for an
open project's panes and sessions, under
`/sys/fs/cgroup/user.slice/user-<uid>.slice/user@<uid>.service/<slice>/<unit>`,
the slice read back off the unit's prefix (`sliceOf` in `scope.ts`), and its
`memory.max` for the cap the kernel kills at (`max` for none). A scope that has ended
has neither file and is left out; a sweep that changes nothing on screen sends
nothing, and a window that opens, reloads or connects as a second screen asks
for the last reading (`memory:read`) rather than waiting for a figure to move. A
sweep that throws is held on the status bar and the next one runs anyway. The
figures are added up by the pane the window draws: a pane's shell under its own
id, a worker screen's session under its pane, a page's main session on main.
The manager shows it last on the pane's line in its project's preview
(`2.1 GB`) and the status bar ends on the focused pane's. From 80% of a scope's
MemoryMax (an agent's is 4G) the figure names the cap (`3.3 GB of 4.0 GB`): at
MemoryMax the kernel kills the scope's largest process. Off Linux nothing is read and nothing is
shown.

When a pane closes, by its close key or `pane release`, pane.close kills its
shell, ends its screen and then runs `systemctl --user stop <unit>` for the
shell's scope and every scope a screen of the pane ran in, so a dev server,
watcher or script either one detached goes with it instead of outliving the
pane. systemd sends SIGTERM to what is left and SIGKILL five seconds later
(`TimeoutStopSec` on every scope), and the answer waits for that; the pane is
off the screen before it. A stop that takes over ten seconds is a failure. A
scope already gone (exit 5, "not loaded") is taken as stopped. Any other
failure still closes the pane, the close's answer names the unit left
running, and it is a warning in the log, since the close key throws the
answer away. A pane with no scope recorded (unscoped, a mac, Windows) stops
nothing.

Two other ways a pane's shell goes stop its scope the same way. Closing a
project (project.close) reads the scopes of every pane it has, the editor's
included, drops the panes and then stops each scope; a unit it could not stop
is named after `closed <project>` and is a warning in the log, since the close
key shows only a refusal. A dispatch that starts a pane's shell over
in place (a terminal agent into a pane that had a shell, or a screen whose
shell had to move folder) stops the old shell's scope once the new shell has
its own; each start is named afresh, so the stop never reaches the new one.
Enter on a pane whose shell exited (pane.restart, behind `pty:restart`) does
the same: the new shell starts, then the dead one's scope is stopped, also
when no new shell starts (a stale `SHELL_COMMAND`). A shell
the pane host kept through a restart that pane.restore does not take back (the
editor's) is killed and its scope stopped after. A failure in any of these
three is a warning in the log, since nobody reads the answer. Every pane
scope stop goes through `stopOrWarn` in `pane/close.ts`, a closed project's
included, so a change to how a scope that will not stop is handled reaches all
of them; its test fails when `stopScope` is called directly anywhere else, but
not when the function is passed along. Main sessions' scopes are stopped apart
from these, at quit and at launch.

At launch the app checks once that `systemd-run` is installed and that
`systemctl --user is-system-running` answers that the manager is up (`degraded`
counts: most desktops are). Until it has answered, and for the whole run if it
says no, every pane starts unscoped, with one warning in the log saying why.
Every pane waits on the check the way it waits on the pane host, and every
session waits on it too, so nothing started at launch is unscoped for
being early (processes-decision-4).

The same launch writes `agents.slice`, `panes.slice` and `jobs.slice` into
`$XDG_CONFIG_HOME/systemd/user` (`~/.config/systemd/user`) when any is
missing, with a drop-in `10-dashboard.conf` in `agents.slice.d` and
`jobs.slice.d` that lifts the `MemoryHigh` an older file still has, and runs
`systemctl --user daemon-reload`, through the action
`processes.install-slices`. A file that is there is never written over: tune
the slice with a drop-in, `~/.config/systemd/user/agents.slice.d/override.conf`,
then `systemctl --user daemon-reload` (processes-decision-2).

### Out of memory

Every capped scope (an agent's, a main's, a job's) runs with
`OOMPolicy=continue`: a process that takes the scope to `MemoryMax` is killed
by the kernel, the largest in the scope, and the rest go on. The scope has no
swap and no `MemoryHigh`, so the kill comes as the scope reaches its cap,
rather than the scope being swapped and slowed short of it for minutes while
every other pane waits on the same swap disk (processes-decision-11). An agent
whose `tsc` was killed sees its Bash call end with 137 and keeps working. systemd's
default, `stop`, ended the whole scope with it, Claude included, and nothing
said why (processes-decision-7).

Every capped scope also gives its node processes a heap that fits it:
`systemd-run --setenv` starts the command with `--max-old-space-size` at 60% of
the scope's `MemoryMax` first in `NODE_OPTIONS` (6144M in a job, 2457M
in a default agent), and `DASHBOARD_NODE_HEAP` naming that flag.
The environment's own `NODE_OPTIONS` follows it, so a heap the asker set wins;
an outer scope's flag, named by `DASHBOARD_NODE_HEAP`, is dropped, so a job asked
from an agent's pane gets the job's heap. `ScopeRequest` makes every door name
the environment its process starts with (`src/main/processes/node-heap.ts`,
processes-decision-10).

An agent's or a main's scope also sets `VITEST_MAX_WORKERS`, one per 2G of its
cap and at least one (2 at the default 4G): a vitest run of one folder, light by
its words, forked 9 workers of 400-450M, and one of five files 4 of up to 877M,
both killed at the 4G cap. A job's scope sets it empty, which vitest reads as unset, so a job
asked from an agent's pane picks its own count; one on the job's line still
wins. Jest has no such variable (`src/main/processes/scope.ts`).

The agent is told what the 137 was (processes-decision-8). `board guard
--jobs`, which every session the app starts runs on a failed Bash call too
(`src/main/workflow/killed-at-cap.ts`), reads its own scope off
`/proc/self/cgroup`; a call that ended with exit 137 while the journal holds a
kill in that scope since the call started gets a note beside its result:
killed at this pane's cap (`4G`, its `memory.max`) when the scope's
`memory.events` counts an `oom`, under the cap with the agents' shared memory
full when it counts none, and neither when the file cannot be read; then what
the job queue takes or what else holds less, with no word of the queue while jobs
is turned off. While jobs is on, a run the guard knows is heavy never gets
here: it is refused before it starts. Off, it runs in the pane and can. And the
memory sweep reads each agent scope's `memory.events` beside its
`memory.current`: a rise in `oom_kill` since the last sweep tells that
project's main which pane, which scope and, when `oom` rose with it, which
cap; with `oom` still, the kill was the agents slice's or the machine's, and
main reads that the agents together filled it. An `oom` read a sweep before
its `oom_kill` (the kernel counts one before its killer runs, the other after)
is held for the kill that follows. Either way it names whether
the process killed was the call's or the agent's own (its language server, an
MCP server).
A scope's first reading is its starting count, so a kill while the app was
closed is not told. Each kill told is also recorded in the friction log as
`memory-kill` (docs/friction).

The notice names the process killed (`killed-process.ts`): its pid, name and
size from the kernel's own line (`journalctl -k`), and its command line from
the sweep's last look at the scope's `cgroup.procs`, since the process is gone
by the time the kill is seen. `MainThread` is node's name for its main thread,
so a node process reads as one: both kills of 2026-12-03 and 12-04 were the
vitest an agent's `npx vitest` started, 3.6G at the 4G cap. A process started
and killed between two looks is named without its command line; a kernel log
that will not answer names nothing.

When the process killed is Claude itself, its death says so. The user manager
logs one line per kill with the scope's name (`USER_UNIT`, message id
`fe6faa94e7774663a0da52717891d8ef`), which outlives the scope's collection;
`outOfMemoryKills` in `out-of-memory.ts` reads it with `journalctl --user`,
and every end that was not clean asks it for the minute before the end:

- A Claude screen's session, main's or a worker's, that ends with an error has
  `(out of memory: the kernel killed processes in its scope (<unit>) at its
  memory cap)` added to the error its screen shows. A prompt sent while the journal
  answers waits for that, so it starts the next session after the screen says
  the last one ended (`slot-endings.ts`); a page closed or a screen stopped in
  that time drops the held prompt, so no session starts unseen.
- A worker's death at work, on a screen or in a terminal pane, is told to its
  main within the report settle, the notice naming why its session ended
  (docs/workers). A worker whose stop ended its work is not told again: a
  `/exit` a minute after a killed `tsc` is no death from memory. A terminal
  worker's death of any other cause is told too, by its exit code or the
  signal that killed it (or the pane host lost under it) and the last lines
  its pane printed; its pane is let go once the journal answers, unless an
  agent started in it meanwhile (`src/main/panes/dead-agent.ts`).
- Every pane's death, a plain shell's too, and every screen session's end is
  logged by the same cause with the memory sentence after it, at warn for
  anything but a clean exit. A clean end (exit code 0, a session with no error)
  never asks the journal (`memoryEnding`), so a plain `exit` costs no
  `journalctl`.

Off Linux, unscoped, or with a journal that will not answer, nothing is added.

## Files

Folders: `src/main/processes/`, `src/main/actions/processes/`.

- The decisions: `scope.ts` (the command, its unit name and description),
  `scope-support.ts` (whether scopes work here, every name handed out, and a
  main held until an earlier launch's are stopped), `main-scopes.ts` (a main's
  and an agent's description, the binding, and which earlier mains to stop)
- The runner's name: `scope-runner.ts`, which
  `pane-shell.ts` also reads (docs/panes)
- The edge: `launch-scopes.ts` (the probes, the slice files, daemon-reload,
  stopping a pane's scope, listing and stopping an earlier launch's mains for
  `processes.stop-earlier-mains`, stopping this run's mains at quit
  (`stopMainsNow`), and reading `/proc/self/cgroup` for the unit a main is
  bound to), `spawn-scoped.ts` (the spawn the SDK's
  Claude starts through)
- The stop: `src/main/actions/pane/close.ts` (which unit, and when),
  `src/main/actions/project/close.ts` (every pane's of a closed project),
  `src/main/actions/pane/restart.ts` (a shell started over, by Enter or a
  dispatch), `src/main/actions/pane/restore.ts` (a kept shell not taken back)
- The SDK's Claude: `src/main/chat/claude-process.ts` (which binary, and its
  spawn routed through the scope)
- The slices: `install-slices.ts`, the action and the three unit files' text
- The machine's processes off `/proc`: `process-table.ts`, for the guards,
  the job queue's gate and the watchdog's lost shells (workers-decision-16)
- An earlier launch's mains: `stop-earlier-mains.ts`, the action
- The guard: `process-starts.test.ts` (processes-rule-1)
- The caps: `src/shared/settings/agent-caps.ts` (the fields, defaults and
  what each takes), `agentCapsFor` in `src/main/projects/projects-file.ts` (a
  project's entry over the settings)
- The out-of-memory record: `out-of-memory.ts` (the journal query, the
  sentence a death carries, a cap as a notice names it),
  `src/main/workflow/killed-at-cap.ts` (a killed Bash call's note),
  `src/main/panes/dead-agent.ts` (a dead
  terminal agent told to its main and settled),
  `src/main/chat/slot-endings.ts` (a page's prompt held behind its last
  session's end)
- The readout: `memory-sweep.ts` (which scopes, read where, added up by pane,
  and a kill at an agent's cap told to its main), `killed-process.ts` (which
  process a kill took, from the kernel log and the last look at the scope),
  `src/shared/processes/scope-memory.ts` (the figure and the near-cap mark),
  `src/main/workers/screen-host-server.ts` (each kept session's unit)

## Scenarios

- Given Linux with a user manager, when an agent is started in a pane, then
  `systemctl --user status 'agent-*'` lists its scope under agents.slice with
  MemoryMax 4G, MemorySwapMax 0, no MemoryHigh, TasksMax 1024 and OOMPolicy
  continue; with
  `agents: { memoryMaxGigabytes: 6 }` in the project's projects.yaml entry, the
  next agent started there has MemoryMax 6G.
- Given an agent's test run that grows past its pane's 4G cap, when it reaches
  4G, then the kernel kills its largest process at once: the scope's
  `memory.swap.current` stays 0, its `memory.events` counts an `oom_kill`, and
  idle panes' memory pressure does not rise.
- Given a worker whose Bash call is killed at its pane's 4G cap, when the call
  returns 137, then the worker reads beside it that it was killed at the cap
  and the `job run` line, and its main is told within seconds which pane.
- Given a worker whose Claude is the process the kernel kills at its cap,
  when it dies, then its main is told within seconds that its session ended,
  naming the out-of-memory kill and the scope; a `tsc` killed instead ends its
  Bash call with 137 and the worker goes on.
- Given the same, when a terminal or the editor opens, then its shell is in a
  `pane-*.scope` under panes.slice.
- Given the same, when a page's Claude screen starts its session, then
  `systemctl --user status 'agent-main-*'` lists the CLI in its scope; a worker
  screen's CLI is in its own `agent-*` scope, started by the screen host.
- Given three agents each running a test suite, when you run `systemd-cgls
  --user`, then each agent's processes are in its own scope and Dashboard's main
  process is under neither slice.
- Given no `agents.slice` in `~/.config/systemd/user`, when the app starts, then
  it is written, the manager reloaded, and the log says so; given one edited by
  hand, it is left as it is.
- Given a mac, Windows, or Linux without `systemd-run`, when a pane opens, then
  it runs exactly as before; on Linux the log says once why it is unscoped.
- Given a worker the pane host kept through a restart, when the app opens again,
  then the pane knows its scope's name again.
- Given an agent pane that ran `sleep 1000 &` and disowned it, when the pane is
  released or closed, then the sleep is gone and its scope is inactive.
- Given a worker screen that started a detached script ignoring SIGTERM, when its
  Claude is killed and the pane released, then within ten seconds the release
  answers and the script is gone.
- Given a project whose pane ran `sleep 1000 &` and disowned it, when the
  project closes, then the sleep is gone and the pane's scope is inactive.
- Given a shell pane that ran `sleep 1000 &` and disowned it, when an agent is
  dispatched into it as a terminal, then the sleep is gone, the old `pane-*`
  scope is inactive, and the agent runs in a new `agent-*` scope.
- Given a shell pane that ran `sleep 1000 &`, disowned it and exited, when
  you press Enter on it, then the sleep is gone, the old scope is inactive and
  the new shell runs in a scope of its own.
- Given a project whose editor the pane host kept (a build from before the
  editor ran in the app), when the project opens again, then that shell is
  killed and its scope is inactive.
- Given a pane whose scope already ended, when it closes, then it closes as any
  pane does and nothing is reported.
- Given an agent pane running a test suite, when you open the manager, then
  its line in its project's preview ends on its scope's memory.current within
  five seconds, and the status bar on that pane ends on the same figure.
- Given an agent whose scope holds 5G, then its figure reads `5.0 GB of 6.0 GB`
  in its project's preview on the manager.
- Given a worker screen the screen host kept through a restart, when the app
  opens again, then its row shows the memory of the scope it first started in.
- Given a mac, or a pane host from before scopes, then no Memory figure shows.
- Given a project whose main is running, when the app is killed with
  `kill -9 <pid>` (the pid of `app-dashboard-<pid>.scope`), then
  `systemctl --user list-units 'agent-main-*'` lists none within a second; when
  it quits, the same; and when an older build left one, the next launch stops
  it before the project's main starts and the log names it.
- Given an earlier launch's main that did not stop, when the project's main
  starts, then its screen says it is still running, in which unit, and the
  `systemctl --user stop` that ends it.

## Open questions

- A pane host started by an older build ignores the scope on the spawn request:
  panes stay unscoped until that host exits, once every pane it holds is closed.
- A screen host started by an older build ignores the scope main sends with a
  worker screen: that host's sessions run unscoped until it exits, once no app
  is connected and none of its sessions runs.
- A worker screen whose session ended before the app restarted is not known by
  its scope afterwards, so what it left running outlives the pane's close.
- Only this run's names are checked before one is handed out. A name a previous
  run's pane host still holds collides about once in 36^4 starts of the same
  pane; that pane's `systemd-run` then exits 1 ("already loaded"), and Enter
  starts it again under a new name.
