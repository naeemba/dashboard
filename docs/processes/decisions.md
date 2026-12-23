# Processes: decisions

Settled questions. Read the entry before re-litigating it.

## processes-decision-1: An agent is boxed for light work: 3G before reclaim, 4G before a kill

The 3G high mark went on 2026-12-01 (processes-decision-11); the 4G kill stays.

An agent's and a main's scope run with `MemoryHigh=3G`, `MemoryMax=4G` and
`TasksMax=1024` (`agent-caps.ts`), agreed with the user on 2026-11-30 from
research card d3662716, once the job queue (docs/jobs) gave heavy runs
somewhere else to go. Measured that day: a light pane holds 0.5-1G, about 2G
in new-crm where Claude Code's tsserver alone is 1.7G; the old 6G cap never
bound, but agents.slice sat at its 20G max with 34% full memory pressure,
slowing every agent at once. 3G leaves a light pane, and new-crm's pre-commit
eslint (0.35G measured), room before reclaim; 4G kills a heavy run started in
the pane instead of letting it crowd the slice. The busiest scope peaked at
681 tasks, so 1024 stops a runaway fork without touching real work.

They are settings, not constants: settings.json's `agents` section (the
settings screen's Agents rows), and a project's `agents` entry in projects.yaml
over it field by field (`agentCapsFor`), since a project like new-crm, whose
tsc held 3.6G and runs in its pre-push hook on a 2G baseline, needs more room
than the rest. Read when the scope starts, in `scope.ts`, the one place every scope is
made: every door names its project (`ScopeRequest.projectPath`), so none can
start an agent under another project's caps or the defaults.

The manager's command runner is gone since 2026-12-23, and its `task-*` scopes
with it. Until then, a manager's task kept 6G and 8G, the caps every agent had from 2026-11-09:
it is a build or a suite you started, which is what those caps were sized
for (a single 12G jest run was the one that hurt).

## processes-decision-2: The slices' caps live in their unit files, written once

The slices' `MemoryHigh` and agents.slice's `MemorySwapMax` went on 2026-12-01
(processes-decision-11).

agents.slice: `CPUWeight=30` (a third of a desktop process's default 100, so a
build yields to the window you are typing in), `MemoryHigh=16G`,
`MemoryMax=20G`, `MemorySwapMax=6G`: every agent together leaves the desktop
11-15G of the 31Gi and most of swap. panes.slice has no caps: it is the user's
own shells, grouped so they show apart. jobs.slice, added on 2026-11-30, holds
the job queue's runs: `CPUWeight=50`, `MemoryHigh=10G`, `MemoryMax=12G`
(jobs-decision-3).

They are unit files rather than `-p` flags on each scope because they are per
slice, and a file is what the user can tune with a drop-in without a build.
Written only when missing (processes-rule-2). Neither name has a dash: systemd
reads a dash in a slice name as nesting, and `dashboard-agents.slice` would sit
under an implicit `dashboard.slice`.

## processes-decision-3: Main decides the scope; the pane host only runs it

The spawn request carries the pane's own command (`file`, `args`) and, beside
it, the scoped one with its unit name (`scope`). The host runs `scope` when
there is one, and reports the pane's own command with the unit for a shell it
kept.

Deciding in the host was the other way, and it costs three things: the host
would need its own check of systemd, its own log line and its own random names,
none of which main could see; adoption reads a survivor's `args` as the pane's
command, so the host would have to keep two commands anyway; and main would
learn the unit only from a new message back. With main deciding, an older host
that ignores `scope` just runs the pane unscoped.

## processes-decision-4: Every pane waits on the check, and a pane's kind is read off its command

Projects at launch, the manager's panes, every session-command answer, every
Claude screen's session and every manager task wait on `scopes.ready` beside
the pane host. The check is two probes, plus a
daemon-reload the first time, tens of milliseconds; not waiting left the panes
restored at launch unscoped half the time.

Whether a pane is an agent is `runsAnAgent` on its command, the one predicate
that already says so (pane.dispatch's terminal half is the only thing that gives
a pane a command of its own), rather than a kind carried from pane.dispatch,
pane.open and pane.restore, which would be a second copy of the same answer to
drift from it. A Claude screen's agent runs in the screen host, not the pane:
the shell under it is a plain one.

## processes-decision-5: Main picks a session's scope, and the SDK's spawn only runs it

A Claude screen's session asks for its scope in `chat-sessions.ts` when it
starts, with the CLI's path as the command, and sends the answer with the
session: as data beside the options, since the screen host is another process
and a function cannot cross its socket. `withScope` in `claude-process.ts`, on
both sides, gives the SDK a `spawnClaudeCodeProcess` that runs systemd-run's
options up to its `--`, then whatever command and flags the SDK built. With no
scope it leaves the SDK's own spawn in place.

Asking inside the spawn hook was the other way: it would need the screen host
to have its own systemd check and its own names (processes-decision-3's reasons),
and the unit would not be known until the SDK chose to start the process.

## processes-decision-6: A main's scope says which launch started it, and never outlives the app

A project's main session runs in `agent-main-<project>-<random>.scope` with a
description naming the app's userData folder and a random id for this launch
(`main-scopes.ts`). Three things keep only this launch's main running under a
name:

- At launch, before any main starts, `processes.stop-earlier-mains` lists the
  `agent-main-*` scopes and stops every live one whose description names this
  folder and another launch, and every one an older build started for a main
  (its description is the command line, and its unit is named for the
  `--name main-<x>` in it). It waits for the stop, up to ten seconds, and reads
  back what is left.
- A main about to start whose name one of those still holds asks the stop
  again, and refuses with the unit and the `systemctl --user stop` that ends
  it when it is still there.
- The scope is bound (`BindsTo=`, `After=`) to the app's own unit, read off
  `/proc/self/cgroup` when the user manager runs it (`app-dashboard-<pid>.scope`
  from a desktop launch), so a killed app takes its mains with it. At quit,
  every main this run started is stopped with `--no-block`, which systemd
  carries out after the app has gone.

What it replaced: a main's scope tied to nothing, ended only by the SDK's close
at quit, which a quit does not wait for. On 2026-11-20 each project had two or
three CLIs resuming the same conversation under `main-<project>`, the oldest 22
hours old; a worker's SendMessage reached one of the orphans, so the main on
screen never heard its reports, and the CPU sat at 100%.

The folder in the description keeps a copy on its own userData (the
performance demo) from stopping the installed app's mains. Every other agent's
scope this build starts carries `Dashboard agent for <folder>`, so systemd-run's
default description can only mean an older build: a worker in a project named
`main` (`agent-main-terminal-2-*`, `--name main-terminal-2`) is never stopped.
The one exception is an older build's worker screen in such a project, which
has a main's shape and is stopped once; the fallback goes when older builds do.

## processes-decision-7: A capped scope outlives the process the kernel kills in it

`OOMPolicy=continue` on every scope `scope.ts` caps, from research card
d3662716 (2026-11-30): with systemd's default, `stop`, one `tsc` reaching an
agent's 8G stopped the whole scope, Claude with it, silently. With `continue`
the kernel kills only the largest process and the agent reads 137.

Why an agent died is read from the user journal, not the scope's
`memory.events`: a scope whose last process has gone is collected
(`--collect`), and its cgroup files with it, before anyone asks; the user
manager's out-of-memory line stays. The kernel log names the process killed,
but only a reader of the kernel log may read it, so a kill in the minute
before a death is taken as its cause. A notice for a dead worker waits on
nothing, so it goes out within the report settle rather than the three-minute
grace a stop that did not say gets.

## processes-decision-8: A command killed at the pane's cap is told so, to the agent and to main

Without it an agent reads `Exit code 137` and `Killed`, and runs the same
command again into the same cap. So `board guard --jobs`, the entry only the
sessions the app starts carry, also runs on PostToolUseFailure for Bash
(Claude Code reports a non-zero exit as a failure, with `Exit code 137` first
in its error and the call's `duration_ms`). It answers only a 137 while the
journal holds a kill in the hook's own scope since the call started, and adds
a note naming the cap, what the job queue takes and to hold less otherwise
(`killed-at-cap.ts`). Every call it hears is one the guard let through: a run
the guard knows is heavy is refused before it starts, so the note never names
a run as `job run` would take it.

Both readers count a kill in the scope whichever limit forced it: the journal's
line and `oom_kill` count one forced by agents.slice's own 20G as well. Telling
the agent "at your 4G cap" then has it cut down a command that fits its box
while the slice is what is full. So both claim the cap only from the scope's
`oom` in `memory.events`, which counts its own limit alone: the note when it
is above 0, the sweep when it rose with `oom_kill`; any other kill is told as
the agents together filling their shared memory. `oom` is on every cgroup v2
kernel; `memory.peak`, which needs 5.19, told a cap kill on Ubuntu 22.04 as
the slice's.

The card asked for a rise in the scope's `memory.events`. The hook reads the
journal instead (`outOfMemoryKills`, the one reader deaths already use): a
rise needs the count from before the call, which only a second hook writing
a file could keep, while the journal's line is dated, and measured there the
moment the killed command returns. The memory sweep, which reads every scope
every five seconds anyway, is where `memory.events` is read: its last reading
is the before, and a rise tells the project's main.

## processes-decision-9: No CPU quota on a pane, and no box off Linux

No `CPUQuota`: an idle machine would hold a single test file to its quota for
nothing. `CPUWeight=30` on agents.slice (processes-decision-2) already yields
to the desktop under contention, and the job queue's slots keep heavy runs few
(jobs-decision-2).

A mac has no cgroups (`taskpolicy` lowers priority only, and `RLIMIT_RSS` is
ignored), and Windows' Job Objects need a native helper around ConPTY. So off
Linux there is no box, and the settings screen's Agents heading says the job
queue is the only limit there.

## processes-decision-10: Node's heap is 75% of its scope's MemoryHigh, set by the scope

Since 2026-12-01, 60% of `MemoryMax`, which keeps a job's 6144M
(processes-decision-11).

On 2026-11-30 three of new-crm's `npm run type-check` jobs ended exit 134,
V8's FatalProcessOutOfMemory, at about 2.2G in a scope capped at 8G: node's
default heap (about 2G on a 31G machine) runs out long before any cap, so the
cap never decides. Workers retried by hand with `--max-old-space-size=6144`.

One rule for every capped scope: `--max-old-space-size` at 75% of `MemoryHigh`,
the rest left for memory outside the heap and the scope's other processes. In a
default agent scope (3G/4G) node's default heap already aborts first, near 2G;
2304M keeps that order, a crash the process reports before the kernel throttles
or kills, and grows with a project that raises its caps.

The scope sets it, in `scopedCommand`, because every door (pane, screen or main
session, manager task, job) starts through it: a flag added per door is one a
new door forgets. `--setenv` rather than the spawn's own environment, so the
pane host and the Agent SDK's spawn need no change. The flag goes first in
`NODE_OPTIONS`, since node takes the last of a repeated flag: a heap the asker
set wins without parsing for it. A job takes its asker's whole environment, an
agent scope's flag in it, so `DASHBOARD_NODE_HEAP` names the flag a scope set
and the next scope drops it.


## processes-decision-11: A capped scope has no swap and no high mark: it is killed at its cap

Every scope `scope.ts` caps (an agent's, a main's, a task's, a job's) runs with
`MemorySwapMax=0` and no `MemoryHigh`; agents.slice and jobs.slice lose their
`MemoryHigh` too, and agents.slice its `MemorySwapMax`, which no scope under it
can use any more.

Measured 2026-12-01 on v2.63.0: full memory pressure at 92-95% with 11G
available. Two agent scopes sat above `MemoryHigh` (dashboard's at 3.35G of 3G
with 1.4G swapped, new-crm's at 5.2G of 5G running jest with four workers), and
every scope stalled 45-60%, idle mains at 0.3G included, on the one swap disk.
The scopes' own `memory.events` that day: new-crm-terminal-6 crossed its high
mark 211,002 times and its max 0 times, no scope had an `oom_kill`, and idle
mains that never crossed theirs held 100-214M in swap and 12-18 minutes of
full stall each.

The kernel says why (docs.kernel.org, cgroup-v2, `memory.high`): "Going over
the high limit never invokes the OOM killer and under extreme conditions the
limit may be breached. The high limit should be used in scenarios where an
external process monitors the limited cgroup to alleviate heavy reclaim
pressure." Nothing here monitors, so a scope over its high mark is reclaimed
into swap and slowed, and the kill at `MemoryMax` never comes.

`MemorySwapMax=0` alone would be worse. In `mm/memcontrol.c`
(`__mem_cgroup_handle_over_high`), a task over `memory.high` whose reclaim
frees nothing is put to sleep with `schedule_timeout_killable`, up to
`MEMCG_MAX_HIGH_DELAY_JIFFIES` (two seconds) at a time, again and again: with
nothing to swap, the scope freezes between the marks instead of crawling. A
high mark just under the max only narrows that window: the penalty is the
square of the overage, still tens of milliseconds per 256K a few percent over.
The overage is the largest along the path to the root (`mem_find_max_overage`),
so a slice over its own high mark freezes every scope in it, which is why the
slices lose theirs too.

So the only mark is `MemoryMax`. Page cache is still reclaimed there before the
kernel kills, and the kill is the one the 137 note (processes-decision-8) and
main's notice already read off `oom_kill` and the journal. A small swap cap
instead of none would only delay the same kill by the time the cap takes to
fill, on the disk every pane shares. What is given up: an idle Claude's cold
pages (100-214M a main) stay in memory instead of going to swap.

Jobs get the same, though theirs is the queue meant for heavy runs: a job
swapping between 8G and 10G stalls every pane exactly as an agent does, and the
job's asker reads its exit 137 and can run it with less at once. systemd-oomd's
`ManagedOOMMemoryPressure` was the other way to act on a stalling scope; it
stops the whole scope, Claude with it, which processes-decision-7 ruled out.

The settings' and projects.yaml's `memoryHighGigabytes` went with the mark. A
file that still names it reads as before with the field dropped
(`RETIRED_AGENT_CAP_FIELD`), since an unknown field makes the whole
projects.yaml unreadable. Node's heap moved from 75% of `MemoryHigh` to 60% of
`MemoryMax`, which keeps a job's 6144M (processes-decision-10), and the
manager's near mark from 80% of `MemoryHigh` to 80% of `MemoryMax`.

The slice files are written only when missing (processes-rule-2), so a machine
that has them would keep their `MemoryHigh`, and with the scopes' swap off a
slice over it freezes every scope in it. The launch writes a drop-in instead,
`agents.slice.d/10-dashboard.conf` and `jobs.slice.d/10-dashboard.conf`, with
`MemoryHigh=infinity` and `MemorySwapMax=infinity`: the main file is never
written over, and a user's `override.conf` sorts after it and still wins.
