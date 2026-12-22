---
id: 2ffc1b51-af8d-40dd-a1be-97a22a6fa602
title: Needs-you reads main's stall state instead of its own 30-minute output rule
column: Done
order: 16.666666666666668
priority: high
parent: null
branch: needs-you-reads-main-s-stall-state-instead
pullRequest: 475
createdAt: 2026-11-28T21:35:24.365Z
updatedAt: 2026-11-29T02:45:17.245Z
finishedAt: 2026-11-29T02:45:17.245Z
---

Whole-app review 2026-11-29.
Problem: needs-you.ts:14 hard-codes `STALL_MS = 30 * 60_000`, and isStalled (69-72, used at 87-88) checks `now - pane.lastPrintedAt >= STALL_MS`. lastPrintedAt is the last pty print (pane-output-wiring.ts:19) or screen.lastEventAt() (manager/pane-reading.ts:17). The stall that `pane list`, `pane status`, the workers popup and main's notice use is stall.ts (25-27, 61): silentMinutes(lastSign, now, stallMinutes) with workers.stallMinutes (default 20, settings.ts:102), where a sign of life is a hook. workers-decision-13 (docs/workers/decisions.md:730-740) explicitly rejects pane output as a sign of life, because the spinner redraws every second. needs-you is the older, contradicted rule.
What happens: a terminal worker hung on a test that never ends keeps its spinner redrawing. `pane list` and main call it stalled at 20 minutes, but the manager's Needs-you list never shows 'agent gone quiet'. In the other direction, set workers.stallMinutes to 60 for long builds: main stays quiet while Needs-you flags the same worker at 30 minutes.
Root fix: send main's per-pane stalled state (the 'stalled' WorkerStatus, session-requests.ts:674) to the manager for every open project. The renderer already gets the roster for the workers popup (chat-workers-view.ts); the manager page needs it for all projects. In needs-you, read that state for the 'stalled' need and take `since` from the stall's start. Decide on purpose what happens to a pane the stall watch does not track (for example a card-worktree pane outside main's workers): either state in docs/manager that it is never listed stalled, or bring it into the watch.
Deleted: STALL_MS and the lastPrintedAt check in isStalled.
Guard: needs-you tests that a pane is listed stalled exactly when its roster entry is 'stalled', with `since` from the stall start, and not when only its output is old.
Files: src/shared/manager/needs-you.ts, src/main/workers/stall.ts, src/main/workers/session-requests.ts, src/renderer/manager/pane-reading.ts, src/renderer/panes/pane-output-wiring.ts, docs/manager/README.md

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T02:31:21.600Z -->

Pull request #475 opened: Needs you reads main's stall state instead of its own 30-minute output rule https://github.com/naeemba/dashboard/pull/475

<!-- comment 2026-11-29T02:31:28.932Z -->

Main's note for the review: #475 drops the 30-minute output rule, so an agent no main dispatched, and a worker resumed after a restart, are now never listed stalled in Needs-you. Before, they were. Weigh whether that's a lost signal or a correct narrowing; if lost, say what would bring those agents onto main's stall watch rather than keeping a second rule.

<!-- comment 2026-11-29T02:44:52.519Z -->

Review loop: converged, ready to merge (floor-addressed after 1 round). The one finding, a low docs gap, is fixed in 4538c3af: docs/manager/README.md now says a worker inside a tool call counts as stalled only after 30 minutes (TOOL_CEILING_MINUTES). Nothing rejected, no conflicts, CI passed on the head commit. Still open for the user: the review raised nothing on main's note that agents main never dispatched, and workers resumed after a restart, are no longer listed stalled in Needs-you, so that tradeoff is unjudged.

<!-- comment 2026-11-29T02:45:17.182Z -->

Pull request #475 merged: Needs you reads main's stall state instead of its own 30-minute output rule https://github.com/naeemba/dashboard/pull/475
