---
id: 20822244-a4b5-43dc-86ab-a1700cb7cd41
title: Tests that still fail only under load, despite the heavy-check lock
column: Done
order: 388
priority: medium
parent: null
branch: tests-that-still-fail-only-under-load-despi
pullRequest: 461
createdAt: 2026-11-29T00:27:09.160Z
updatedAt: 2026-11-29T02:21:29.556Z
finishedAt: 2026-11-29T02:21:29.556Z
---

Seen 2026-11-29 across 6 workers' pnpm check runs at load 58-134: session-requests.test.ts 'Electron failed to install correctly' (several times, passes alone), remote-client.test.ts (timing), eslint.config.test.ts (5 s timeout), pane-host.test.ts (once). Each passes when rerun alone, so workers learn to wave failures off as 'load', which hides a real one. Card d29c16d1 (#384) added a machine-wide lock for heavy checks: read it first and find why these still flake (not under the lock, a fixed timeout, Electron resolved per worktree). Fix each at its cause (no longer timeouts), not by retries. List every test with a wall-clock timeout or a sleep-based wait.
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T00:35:40.483Z -->

Another load-only failure: src/main/ship/ship-flow.test.ts 'a ship whose fetch fails > stops before the worktree and says which fetch failed and why' timed out at 5000ms on the windows job of #454 (run 46206395995), unrelated to that PR's change.

<!-- comment 2026-11-29T00:48:36.508Z -->

Overlap check: #455 changes src/main/workers/session-requests.ts and #452 changes src/renderer/nvim/file-link-open.test.ts (one of the sleep-wait tests). Neither works on test flake. Planned root fix for 'Electron failed to install correctly': this worktree's node_modules/electron has no path.txt or dist/, so every vitest worker that imports a module reaching 'electron' (34 test files, via browser-views.ts and app/channels.ts) runs electron's lazy downloader (spawnSync install.js) at import time, all at once, extracting into the same dist/. Fix once in vitest.config.ts: alias 'electron' to a stub, so no test runs the downloader. I will not touch session-requests.ts or file-link-open.test.ts.

<!-- comment 2026-11-29T00:56:02.793Z -->

Left out of this PR (main's condition 3), test files that still wait on a fixed real-time sleep and could flake the same way: remote-host.test.ts settle() 100 ms; remote-ipc.test.ts settle() 100 ms; screen-host.test.ts settle() 30 ms; pane-screen-copy.test.ts parsed() 50 ms; app-handshake.test.ts 100 ms; pane-host-older.test.ts 50/100/200 ms. Each moves to until(condition) from src/main/testing/until.ts, which this PR adds. Not load-dependent: the setTimeout(resolve, 0) event-loop yields in board-sync-queue, worktree-sizes, row-notice, close-project, board-saves, board-writes and manager-reads. The 18 files on vi.useFakeTimers are fine. Only clock left: remote-client's three reconnect tests keep their 10 s timeout around the real 2 s RECONNECT_MS.

<!-- comment 2026-11-29T01:03:02.285Z -->

Pull request #461 opened: Tests wait on what they wait for, not on the machine's load https://github.com/naeemba/dashboard/pull/461

<!-- comment 2026-11-29T02:21:29.494Z -->

Pull request #461 merged: Tests wait on what they wait for, not on the machine's load https://github.com/naeemba/dashboard/pull/461
