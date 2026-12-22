---
id: 9663b614-1960-42cf-b154-5252c51fa7d5
title: Cap each pane's CPU and memory
column: Done
order: 16.70646766169154
priority: high
parent: null
branch: cap-each-pane-s-cpu-and-memory
pullRequest: 502
createdAt: 2026-11-30T08:57:59.814Z
updatedAt: 2026-11-30T17:21:28.713Z
finishedAt: 2026-11-30T17:21:28.713Z
---

Tighten the agent box, after the job queue (7d555cce) lands so heavy work has somewhere to go. Design approved by the user 2026-11-30 from research d3662716 (board show d3662716). Most of this exists (docs/processes): every agent, main and task already runs in its own scope with MemoryHigh 6G and Max 8G. Measured 2026-11-30: a light pane is 0.5-1G, ~2G in new-crm where Claude Code's tsserver alone is 1.7G; the 6G cap never bound, but agents.slice sat at its 20G max with 34% full memory pressure.
Change: (1) in scope.ts, agent and main get MemoryHigh 3G, MemoryMax 4G, TasksMax 1024 (OOMPolicy=continue lands in its own card first); limits are settings with those defaults, overridable per project (new-crm's 2G baseline needs the headroom - check that git's pre-commit tsc still fits). (2) A PostToolUse hook in board guard sees exit 137 plus an oom_kill rise in the scope's memory.events and adds 'killed at the pane's cap: dashboard job run -- <cmd>'; the memory sweep tells main. (3) No CPUQuota: CPUWeight plus the job slots cover CPU, and a quota slows single-file test runs. (4) Off Linux: no box; the settings screen says the job queue is the only limit there. (5) Not a wall: systemd-run --user escapes it (tested); the guard refuses that (7d555cce item 4). QUALITY BAR (user, 2026-11-30): engineer it properly and implement it cleanly; this is a first version the user will retro and then fix, so build it complete, not a stub. Before reporting: read docs/processes and docs/workflow (processes-decision-2/3/5, workflow-decision-14) and fit the existing design instead of beside it; every door (CLI, MCP tools in mcp-tools.ts, settings screen, help, README, docs) updated in the same PR; no dead code left (deleted paths deleted, not bypassed); pnpm check green; list in the report anything that only a hand check in the rebuilt app can prove. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T16:39:28.926Z -->

Pull request #502 opened: Box each agent at 3G/4G with per-project caps, and say when the box kills a command https://github.com/naeemba/dashboard/pull/502

<!-- comment 2026-11-30T16:43:49.430Z -->

User approved (2026-11-30): new-crm gets agents: { memoryHighGigabytes: 5, memoryMaxGigabytes: 6 } in ~/.dashboard/projects.yaml. Not applied yet: the installed 2.62.0 refuses the unknown 'agents' field and every project command fails, so main adds it right after the rebuild that carries #502 (check the key names against the merged code).

<!-- comment 2026-11-30T17:19:47.888Z -->

Review loop converged in 3 rounds, ready to merge. Round 1 fixed 4 findings (2e0d8a03: claim the cap only for a kill at it, keep MemoryHigh under MemoryMax, one shared cgroup reader). Round 2 fixed 3 (80336c47: claim the cap from the memory.events oom count, read it before the kill, read a hand-edited high mark). Round 3 left nothing open. None rejected, nothing waiting on a person. CI is green on the head commit. Hand checks in the rebuilt app are still owed, and new-crm's agents override is applied after the rebuild (comment #2).

<!-- comment 2026-11-30T17:21:28.680Z -->

Pull request #502 merged: Box each agent at 3G/4G with per-project caps, and say when the box kills a command https://github.com/naeemba/dashboard/pull/502
