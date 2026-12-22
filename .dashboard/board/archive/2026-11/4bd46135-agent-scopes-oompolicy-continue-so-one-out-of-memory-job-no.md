---
id: 4bd46135-1ec3-4afe-8056-b5fb0a38c225
title: "Agent scopes: OOMPolicy=continue, so one out-of-memory job no longer kills the whole pane"
column: Done
order: 16.701492537313435
priority: high
parent: null
branch: agent-scopes-oompolicy-continue-so-one-out
pullRequest: 493
createdAt: 2026-11-30T09:28:39.261Z
updatedAt: 2026-11-30T11:25:23.948Z
finishedAt: 2026-11-30T11:25:23.948Z
---

Found by research d3662716 (2026-11-30): every agent/main/task scope runs with systemd's default OOMPolicy=stop (systemctl show). When one tsc or test run is OOM-killed at the scope's MemoryMax, systemd stops the WHOLE scope: Claude dies with it, silently, and nothing reports it. Ask: scopedCommand in src/main/processes/scope.ts passes -p OOMPolicy=continue for every scope kind it caps, so only the largest process dies and the agent's Bash returns 137; a pane whose scope is nonetheless stopped by the kernel is reported to its main as that, not as a silent stop. Test at scope.ts. QUALITY BAR (user, 2026-11-30): engineer it properly and implement it cleanly; this is a first version the user will retro and then fix, so build it complete, not a stub. Before reporting: read docs/processes and docs/workflow (processes-decision-2/3/5, workflow-decision-14) and fit the existing design instead of beside it; every door (CLI, MCP tools in mcp-tools.ts, settings screen, help, README, docs) updated in the same PR; no dead code left (deleted paths deleted, not bypassed); pnpm check green; list in the report anything that only a hand check in the rebuilt app can prove. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T09:39:47.019Z -->

Overlap check: #491 (card 058a82c0, Main is told when a review starts) also edits src/main/workers/session-requests.ts (hunks near lines 181 and 658) and src/main/main.ts (near 253 and 600). This card will touch session-requests.ts (the stop notice at ~282, a new ended() entry) and main.ts (pane ended at ~225, chat-session wiring), different hunks; no file overlap with #488. Plan: scope.ts adds OOMPolicy=continue for agent/main/task; a death of an agent (screen session ending with an error, or a terminal agent pane exiting) asks the user journal for the kernel's OOM record on its unit (MESSAGE_ID fe6faa94..., verified here: present the moment the scope exits) and the screen's ended line and main's stop notice name it.

<!-- comment 2026-11-30T10:05:23.062Z -->

Pull request #493 opened: Capped scopes run OOMPolicy=continue, and an agent killed for memory is reported as that https://github.com/naeemba/dashboard/pull/493

<!-- comment 2026-11-30T11:24:00.029Z -->

Review loop: converged, ready to merge. 3 rounds, 8 findings fixed, 0 rejected (commits 76a057f8, 4f459073, 67d8a1ae, a8fe287a, e7ea2095); the two floor threads (stop(slot) drops a held prompt; slot-endings.ts in docs/chat/README.md) were fixed and verified. CI green on e7ea2095, no conflicts. Still needs a hand check in the rebuilt app: a real OOM kill inside a capped scope leaves Claude alive with Bash returning 137, and a scope the kernel stops anyway is reported to main as out of memory.

<!-- comment 2026-11-30T11:25:23.867Z -->

Pull request #493 merged: Capped scopes run OOMPolicy=continue, and an agent killed for memory is reported as that https://github.com/naeemba/dashboard/pull/493
