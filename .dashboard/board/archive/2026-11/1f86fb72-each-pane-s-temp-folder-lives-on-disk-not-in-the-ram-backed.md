---
id: 1f86fb72-0e1d-4e02-9da8-5c3e540b69db
title: Each pane's temp folder lives on disk, not in the RAM-backed /tmp
column: Done
order: 16.71144278606965
priority: high
parent: null
branch: each-pane-s-temp-folder-lives-on-disk-not-i
pullRequest: 504
createdAt: 2026-11-30T19:18:31.630Z
updatedAt: 2026-11-30T19:58:25.359Z
finishedAt: 2026-11-30T19:58:25.359Z
---

Measured 2026-11-30 after v2.63.0: memory full-pressure 75-80% (avg300), 8G swap used, while no agent scope was near its cap. /tmp is a 16G tmpfs and held 9.4G: /tmp/jest_rs 4.6G, /tmp/node-compile-cache 1.9G, /tmp/tsx-1000 790M, mongo-memory-server copies ~300M each. tmpfs pages are shmem, charged outside the per-pane caps, so the box (#502) never saw them. Deleting the two caches freed 6.3G and pressure fell from 48% to 0.6%. Ask: every process the app starts (panes, screens, mains, jobs, tasks) gets TMPDIR (and TMP/TEMP) pointing at a disk folder per pane, e.g. $XDG_CACHE_HOME/dashboard/tmp/<pane key>, created on spawn and removed when the pane goes (and swept at launch for panes that no longer exist, like the port leases in #495). Check what still writes to /tmp regardless of TMPDIR (jest's cacheDirectory default uses os.tmpdir(); NODE_COMPILE_CACHE; mongo-memory-server) and say which follow TMPDIR. Linux and macOS; Windows already uses a disk temp. Quality bar: engineer it properly; every door (pane-shells, chat-sessions/screen host, job-runner, task-runner — withPaneId / scopedCommand are the shared points), docs, settings, no dead code, pnpm check green; list what only a hand check in the rebuilt app proves. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T19:21:12.947Z -->

Overlap: card e9b18826 (Worker panes run without Claude Code's TypeScript language server, branch worker-panes-run-without-claude-code-s-type, no commits yet) works the same doors. Both likely touch src/main/command/pane-environment.ts (leasedPaneEnvironment, the one place panes, screens and mains get their environment), src/main/command/pane-environment-doors.test.ts, src/main/manager/task-runner.ts and docs/command/README.md. This card adds TMPDIR/TMP/TEMP there plus a per-pane folder module beside pane-ports.ts.

<!-- comment 2026-11-30T19:36:24.288Z -->

Pull request #504 opened: Each pane's temporary folder lives on disk, not in the RAM-backed /tmp https://github.com/naeemba/dashboard/pull/504

<!-- comment 2026-11-30T19:51:32.050Z -->

Review loop: converged, ready to merge. 2 rounds, 6 threads addressed, 0 rejected (e6d4833c: an unwritable cache home keeps the inherited TMPDIR instead of breaking spawns, a busy removal is retried, Windows-neutral test assertions, docs; a59f6ad1: command docs say so). CI green on a59f6ad1. Left at the floor (low): optionally have take()'s catch log a warning once per run. Design unchanged.

<!-- comment 2026-11-30T19:58:25.316Z -->

Pull request #504 merged: Each pane's temporary folder lives on disk, not in the RAM-backed /tmp https://github.com/naeemba/dashboard/pull/504
