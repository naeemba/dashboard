---
id: 7d555cce-03be-46e4-92c0-8852d368b4da
title: "Panes on one machine: test runs wait instead of refusing, and each pane gets its own port"
column: Done
order: 420
priority: medium
parent: null
branch: panes-on-one-machine-test-runs-wait-instead
pullRequest: 497
createdAt: 2026-11-29T20:48:18.005Z
updatedAt: 2026-11-30T15:49:29.580Z
finishedAt: 2026-11-30T15:49:29.580Z
---

A machine-wide job queue for heavy commands (build, tsc, lint, test suites, e2e), beside the pane queue (which stays). The app runs the jobs, not the agents. Design approved by the user 2026-11-30 from research d3662716 (read its comment: board show d3662716). Background (2.62.0 retro): 8 panes ran their own heavy checks at once - load 57-80 on 16 cores, tsc OOM twice, timings skewed, three workers idle 4.5 h after their background check died with no notice. Today heavy-run-wait.ts (workflow-decision-14) holds heavy Bash calls up to 9 min and then lets every waiter run at once; the queue replaces it and never gives up.

1. An agent registers a job: 'dashboard job run -- <command>' (and an MCP tool). It answers at once with a job id and place in line; the agent ends its turn. No waiting, polling or sleeping.
2. Main owns the queue (persisted in userData). The pane host runs each job as a headless pane, scope kind 'job' under a new jobs.slice (CPUWeight=50, MemoryHigh 10G, MemoryMax 12G; per job High 8G, Max 10G, OOMPolicy=continue), so it survives turn end, pane close and app restart. Gate: 2 slots; start the next only while load1 < cores and MemAvailable >= 6G; heavy processes outside jobs count (heavy-run-wait's /proc scan). Run with the cwd and full env the CLI sent (fnm PATH, worktree env, pnpm). One job per worktree: the same command again answers the existing id. Slots and gate thresholds are settings.
3. Delivery: when a job ends, pane.prompt (the pane send path, which wakes an idle session) types 'job <id> <command>: exit N, last 30 lines, full log <path>' into the registering pane; if that pane is gone, stop-notices to the project's main.
4. board guard refuses a heavy Bash call (runsHeavy/startsHeavyRun, exported and shared as the one predicate; add eslint/biome on '.', playwright test, docker compose --build, mvn/gradle) and also 'systemd-run' and writes to cgroup.procs: 'nothing ran; register it with dashboard job run -- <command>, then end your turn'. Refuse, never rewrite. This replaces heavy-run-wait and the one-test-run-per-worktree refusal (#340): delete both. Keep allowed: one test file, --watch, --version, lint-staged and git's pre-commit hook.
5. 'dashboard job list' (queued/running/done, with each job's pane, folder and wait reason) and 'job cancel <id>', plus MCP tools.
6. Workers' system prompt (dispatch.ts) and the work-card skill say: heavy commands go through job run; end your turn and you are woken with the result.
7. Off Linux the same queue runs unscoped.
Report the defaults and why. QUALITY BAR (user, 2026-11-30): engineer it properly and implement it cleanly; this is a first version the user will retro and then fix, so build it complete, not a stub. Before reporting: read docs/processes and docs/workflow (processes-decision-2/3/5, workflow-decision-14) and fit the existing design instead of beside it; every door (CLI, MCP tools in mcp-tools.ts, settings screen, help, README, docs) updated in the same PR; no dead code left (deleted paths deleted, not bypassed); pnpm check green; list in the report anything that only a hand check in the rebuilt app can prove. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T11:26:47.632Z -->

Overlap check before code: (1) a68027aa (ports, branch each-pane-gets-its-own-port-range-in-its-en, uncommitted) edits src/main/skills/background-runs.ts (the work-card skill's long-runs text, which item 6 rewrites for job run), docs/command/README.md and src/main/command/pane-environment.ts (pane env, which a job must reproduce). (2) b4f7d4d4 (command answers, no edits yet) will touch the pane queue answers, mcp-tools.ts and the dashboard command CLI, where this card adds job run/list/cancel and MCP tools. Note: this card's title still says 'each pane gets its own port'; that is a68027aa's job, not built here.

<!-- comment 2026-11-30T12:55:15.708Z -->

Pull request #497 opened: Heavy runs go through a machine-wide job queue the app runs https://github.com/naeemba/dashboard/pull/497

<!-- comment 2026-11-30T15:24:21.668Z -->

Review loop: max-rounds-hit after 6 rounds. All 21 threads were addressed and none rejected; 8 fix commits (0898f025..e8cad7ff). The final check accepted the last fix, there are no conflicts with main, and CI is green on e8cad7ff. Ready to merge, with one design question still open: the heavy-command check in heavy-runs.ts lists flags to refuse, and the security review kept finding commands that get past it, e.g. mvn plugin:goal, npx with a URL or git package, pnpm --registry/--userconfig, a setup file with no .js ending. Each runs code the agent chose as a queued job. That is no escalation, since the agent already has Bash, but the guard's refusal leaks. The fix that holds is a list of allowed flags for each program; that's your call.

<!-- comment 2026-11-30T15:49:29.467Z -->

Pull request #497 merged: Heavy runs go through a machine-wide job queue the app runs https://github.com/naeemba/dashboard/pull/497
