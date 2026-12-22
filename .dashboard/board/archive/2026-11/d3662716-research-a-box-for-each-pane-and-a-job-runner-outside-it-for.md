---
id: d3662716-df1e-4e53-8c8d-e4f759457a36
title: "Research: a box for each pane and a job runner outside it for heavy commands"
column: Done
order: 16.686567164179106
priority: high
parent: null
createdAt: 2026-11-30T09:12:15.481Z
updatedAt: 2026-11-30T09:30:43.076Z
finishedAt: 2026-11-30T09:30:43.076Z
---

Research only, no code. Report to main-dashboard; main relays to the user, who decides before cards 7d555cce (job queue) and 9663b614 (pane caps) are built. Do not move this card.

The user's design (2026-11-30): two parts. (a) The pane is a box with tight CPU/memory limits, enough for an agent's light work (reading, research, git, a single test file). (b) Heavy commands - build, tsc, lint, test suites, e2e - are registered with the dashboard ('dashboard job run -- <cmd>'), queued machine-wide, run by the app OUTSIDE any pane's box without its limits, and the result is typed back into the registering agent's session; the agent ends its turn and does not wait, poll or sleep. The box is the enforcement: today agents ignore written instructions (2.62.0 retro: project briefs beat the dashboard's rules; 8 panes ran their own checks at once, load 57-80 on 16 cores, tsc OOM twice), so a heavy command run inside the box must be slow or impossible rather than merely discouraged. The PreToolUse guard (one-test-run-per-worktree, #340) can refuse heavy commands first, telling the agent to register them; it must refuse, never rewrite input (a rewrite leaves auto mode without a verdict).

Questions to answer with evidence (read the code: pane host, screen host, pool/queue, session hooks, the test guard; check this machine):
1. Boxing on Linux: systemd user scopes/slices (cgroup v2; this machine delegates cpu, memory, pids to user@1000 and 'systemd-run --user --scope -p CPUQuota=50% -p MemoryMax=200M true' works). Where in the pane host/screen host does a pane's process tree start, and can it start inside a scope (including the Claude process, its MCP servers such as codegraph, and children)? What limits are right for 'light work' - measure a typical pane's real CPU/RSS. MemoryHigh vs MemoryMax: what does an agent see when a heavy command hits each? Can the refusal or an OOM notice tell it to use job run?
2. Escaping the box: the job runner must start jobs outside the pane's cgroup - in the app's own slice or a dedicated jobs slice with its own total limit. Confirm that a process the pane starts cannot move itself out (cgroup delegation rules), so the box is a real wall.
3. The job runner: where it lives (main process, pane host, separate host) so jobs survive an agent's turn ending, a pane closing and an app restart; how results are delivered (the queued-start notice path, SendMessage, typing into the pane) and reach a session that is idle; slot/load/memory gate defaults; environment and folder fidelity (worktree env, node version via fnm, pnpm); concurrency with the per-worktree guard.
4. What counts as heavy: a list or patterns per toolchain (pnpm/npm/yarn scripts, tsc, eslint, jest/vitest, playwright, next build, cargo, go test, docker compose); how to handle a project script named 'check' that wraps them; false positives that would block light work.
5. macOS and Windows: what boxing exists (taskpolicy, Job Objects) and what to do where none does - the app runs on all three.
6. Risks and cheaper alternatives: anything that gets 80% of the value with much less (e.g. the guard refusal plus the queue without boxing; nice/ionice on panes), and what each leaves open.
Deliver: a recommended design with the trade-offs, defaults with numbers measured here, and the exact changes to cards 7d555cce and 9663b614 (proposed notes text). Under 1200 words.

<!-- comment 2026-11-30T09:19:09.393Z -->

Research d3662716: box per pane + job runner. Measured 2026-11-30 on this machine (16 cores, 31Gi).

STARTING POINT: half exists (docs/processes). Every agent pane, screen, main and task already runs in its own scope under agents.slice (scope.ts: High 6G, Max 8G, no CPU cap; slice CPUWeight=30, High 16G, Max 20G). heavy-run-wait.ts (workflow-decision-14) already holds heavy Bash calls up to 9 min, then lets them run. 9663b614 as written rebuilds what is there.

MEASURED (live, 19 agent scopes):
- Light pane: 470-870M (Claude 270M, playwright-mcp 260M, codegraph 400M), 5-25% of a core. But Claude Code's LSP tsserver in new-crm is 1.7G, so a light new-crm pane holds ~2G.
- Heavy: new-crm tsc 3.6G at 148% CPU. 8 of 19 scopes peaked 4.2-6.4G; two passed 6G (1100 and 3723 throttle events); one main peaked 4.8G.
- agents.slice peaked at 20.17G = its Max; high events 814M, memory full-pressure avg300 34%, kernel 981k s vs user 407k s (reclaim churn); 15-min load 42. Per-scope caps never bound; the slice cap did, slowing every agent at once.

Q1 BOXING. Trees start at scopedCommand(): the pane host runs systemd-run (processes-decision-3), screen sessions go through withScope (decision-5). Claude, its MCP servers and children are already inside; the box is `-p` flags in scope.ts.
- MemoryHigh: only slowness (reclaim, swap, maybe Bash timeout). No message.
- MemoryMax: scopes run OOMPolicy=stop (systemctl show). One OOM-killed tsc stops the WHOLE scope: Claude dies, silently. Must pass `-p OOMPolicy=continue`; then only the largest process dies, Bash returns 137 "Killed", the agent lives.
- Notice: a PostToolUse hook in board guard sees 137 plus an oom_kill rise in memory.events and adds "killed at the pane's cap: dashboard job run -- <cmd>"; the 5s memory sweep can tell main.

Q2 ESCAPE: NOT A WALL. Tested: inside a capped scope, `systemd-run --user --scope --slice=app.slice` started an uncapped scope outside it via user D-Bus; the whole user@1000 subtree is user-owned, so writing a pid into any leaf's cgroup.procs also works (non-leaf: EBUSY). Only a namespace (bwrap, installed: no bus socket, cgroupfs read-only) walls it, and that breaks the dashboard MCP and browser paths. Recommend no wall: the guard refuses `systemd-run` and cgroup.procs writes. The box makes an ignored rule fail loudly instead of costing the machine; agents ignore briefs, they don't attack cgroups.

Q3 JOB RUNNER. In the pane host, as headless panes (scopedCommand kind 'job', new jobs.slice): the host already survives app restarts, keeps shells and scopes, captures output, reports exit, and main adopts kept shells at launch. So jobs outlive turn, pane and app on all three OSes with no new host. Main owns the queue (persisted in userData) and the gate.
- Delivery: pane.prompt (the `pane send` path, wakes an idle session) types "job <id> exit N, last 30 lines, log <path>" into the registering pane; pane gone -> stop-notices to the project's main.
- Fidelity: the CLI runs in the agent's Bash and sends cwd and process.env (fnm PATH, worktree env, pnpm); run with exactly those.
- Concurrency: one job per worktree; the same command again answers the existing id. Replaces the per-worktree refusal.
- Gate: 2 slots; next starts only while load1 < cores and MemAvailable >= 6G; heavy processes outside jobs count (heavy-run-wait's /proc scan). Job scope High 8G, Max 10G (tsc 3.6G, worst peak 6.4G); jobs.slice CPUWeight=50, High 10G, Max 12G.

Q4 HEAVY. Reuse runsHeavy()/startsHeavyRun() as the one predicate (errors-rule-1): already pm test/check/build/typecheck/test:*/build:*, tsc, vite/next/... build, bare runners, cargo, go test ./..., and it passes targeted reruns. Add eslint/biome on `.`, playwright test, docker compose --build, mvn/gradle. `check` wrappers: covered by HEAVY_SCRIPT; other names (`verify`, `ci`) are missed, and the box backstops. Keep allowed: one test file, --watch, --version, lint-staged and the pre-commit hook (tsc inside git commit plus a 2G tsserver passes a 2G box, hence 3G below).

Q5 macOS/Windows. mac: no cgroups; taskpolicy -c utility only lowers priority, RLIMIT_RSS is ignored. Windows Job Objects cap memory and CPU rate, but node has no API (native helper around ConPTY). Do neither now; the queue plus refusal is the enforcement off Linux; settings say so.

Q6 CHEAPER. Queue plus refusal, no box change, is ~80%: the retro load was heavy runs, which would all go through slots. Left open: runs the predicate misses and the slice crunch above; the box after it is a few flags. No CPUQuota: an idle machine would run a single test file at 2 cores; CPUWeight plus slots cover contention; nice/ionice add nothing over CPUWeight. Risks: a pane-run dev server (next dev 1-3G) killed by a tight box (hence 4G Max); today's 9-min give-up starts every waiter at once (the queue never gives up).

RECOMMENDED: 1) 7d555cce queue first (most of the value); 2) box: agent/main High 3G, Max 4G, OOMPolicy=continue, TasksMax 1024, no CPUQuota, plus the 137 notice; 3) jobs.slice as above; 4) delete the 9-min wait.

PROPOSED NOTES, 7d555cce (replace items 2 and 4, add 7):
"2. Main owns the queue (persisted in userData). The pane host runs each job as a headless pane, scope kind 'job' under a new jobs.slice (CPUWeight=50, MemoryHigh 10G, MemoryMax 12G; per job High 8G, Max 10G, OOMPolicy=continue), so it survives turn end, pane close and app restart. Gate: 2 slots; start the next only while load1 < cores and MemAvailable >= 6G; heavy processes outside jobs count (heavy-run-wait's /proc scan). Run with the cwd and full env the CLI sent. One job per worktree: the same command again answers the existing id.
4. board guard refuses a heavy Bash call (runsHeavy/startsHeavyRun, exported and shared) and also `systemd-run` and writes to cgroup.procs: 'nothing ran; register it with dashboard job run -- <command>, end your turn'. Refuse, never rewrite. This replaces heavy-run-wait and the one-test-run-per-worktree refusal; delete both. Allow git's pre-commit hook.
7. Delivery: pane.prompt into the registering pane; if it is gone, stop-notices to the project's main. Off Linux the same queue runs unscoped."

PROPOSED NOTES, 9663b614 (replace all):
"Most of this exists (docs/processes): every agent, main and task already runs in its own scope with MemoryHigh 6G and Max 8G. Measured 2026-11-30: a light pane is 0.5-1G, ~2G with tsserver; the 6G cap never bound, but agents.slice sat at its 20G max with 34% full memory pressure. Change: (1) in scope.ts, agent and main get MemoryHigh 3G, MemoryMax 4G, TasksMax 1024 and OOMPolicy=continue (today OOMPolicy=stop kills the whole pane, Claude included, when one tsc is OOM-killed); settings in the settings file, defaults those. (2) A PostToolUse hook and the memory sweep turn an oom_kill rise into a notice to the agent ('killed at the pane cap; use dashboard job run') and to main. (3) No CPUQuota: CPUWeight plus the job slots cover CPU, and a quota slows single-file test runs. (4) Off Linux: no box; settings say the job queue is the only limit there. (5) Not a wall: systemd-run --user escapes it (tested); the guard refuses that. Land after 7d555cce so heavy work has somewhere to go before the box tightens."

<!-- comment 2026-11-30T09:30:35.933Z -->

User approved the design 2026-11-30 ('build the first version, then retro and fix'). Written onto 7d555cce and 9663b614; OOMPolicy=continue split out as 4bd46135, first in line.
