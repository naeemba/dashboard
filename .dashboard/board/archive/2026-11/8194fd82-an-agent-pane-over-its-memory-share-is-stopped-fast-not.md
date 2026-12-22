---
id: 8194fd82-3d3b-4821-88bf-5168941765e8
title: An agent pane over its memory share is stopped fast, not swapped until the whole machine stalls
column: Done
order: 16.72139303482587
priority: high
parent: null
branch: an-agent-pane-over-its-memory-share-is-stop
pullRequest: 508
createdAt: 2026-11-30T22:00:48.132Z
updatedAt: 2026-11-30T22:23:25.903Z
finishedAt: 2026-11-30T22:23:25.903Z
---

Measured 2026-12-01 on v2.63.0: memory full-pressure 92-95% (avg60/300) with 11G available and /tmp at 3.9G. Two agent scopes sat above their MemoryHigh: dashboard-terminal-2 at 3.35G (high 3G) with 1.4G swapped (two /simplify probe vitest runs 1.4G + 0.7G plus a tsserver), and new-crm-terminal-6 at 5.2G (high 5G; jest with 4 workers 0.9-1.5G each plus a 1.5G tsserver). Above MemoryHigh the kernel reclaims and swaps that scope instead of killing; swap is one shared disk, so every scope stalled 45-60% even idle mains at 0.3G. The kill at MemoryMax never came because the scopes hovered between high and max. Ask: make a pane over its share fail fast instead of thrashing: evaluate MemorySwapMax=0 (or a small cap) on agent and main scopes, and MemoryHigh close to MemoryMax (or none), measure on this machine which keeps idle panes unstalled while a pane overruns, and pick with evidence; jobs keep swap or not, decide and say why. The 137 note and the main notice (#502) must still fire on the resulting kill. Settings and per-project override stay. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done. Quality bar: engineer it properly, docs, no dead code, pnpm check via the job queue, list hand checks.

<!-- comment 2026-11-30T22:11:24.886Z -->

Pull request #508 opened: Kill a capped scope at its cap instead of swapping it past a high mark https://github.com/naeemba/dashboard/pull/508

<!-- comment 2026-11-30T22:22:22.655Z -->

Review loop: converged, ready to merge. 2 rounds; round 1 fixed 3 findings in 11f2f6c2 (older slice files keep MemoryHigh, so the launch writes agents.slice.d/jobs.slice.d drop-ins lifting MemoryHigh and MemorySwapMax; retired memoryHighGigabytes named in the projects.yaml refusal; README names memory.max as the swept cap). Round 2 clean. CI green on the head commit. Nothing open.

<!-- comment 2026-11-30T22:23:25.867Z -->

Pull request #508 merged: Kill a capped scope at its cap instead of swapping it past a high mark https://github.com/naeemba/dashboard/pull/508
