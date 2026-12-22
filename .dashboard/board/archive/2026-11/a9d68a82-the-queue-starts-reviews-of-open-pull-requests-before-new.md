---
id: a9d68a82-09a2-4223-a6dd-c76d0d7cc137
title: The queue starts reviews of open pull requests before new ships
column: Done
order: 16.65174129353234
priority: high
parent: null
branch: the-queue-starts-reviews-of-open-pull-reque
pullRequest: 456
createdAt: 2026-11-29T00:00:07.738Z
updatedAt: 2026-11-29T01:02:21.222Z
finishedAt: 2026-11-29T01:02:21.222Z
---

Seen 2026-11-29: with 25 ships queued, every review start (board review, the app's move into Review) queued behind them (q12134 32nd, q12141 27th). Finished workers sat in 'done' panes for an hour with their PR unreviewed while new cards started, so open PRs piled up (8 at once) and merges, which unblock the --after chains, came last. nextToStart in src/main/workers/pane-pool.ts is first in, first out across kinds; no decision in docs/workers or docs/ship chooses that order for reviews (checked: docs/ship/decisions.md has none). Wanted: a ready review entry starts before a ready ship or run entry, under the same caps; record it as a decision; the per-entry reasons (#439) still read right. Check every door that queues a review: board review, card.move into Review, the sweep, pane start of a review kind.
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T00:34:31.727Z -->

Pull request #456 opened: Start queued reviews ahead of queued ships and runs https://github.com/naeemba/dashboard/pull/456

<!-- comment 2026-11-29T01:01:45.525Z -->

Review loop: converged, ready to merge. 1 round, floor-addressed. Two threads, both fixed: the docs no longer list pane start as a door that queues a review (it always queues a run; card.review is the only producer), and two long lines were rewrapped. Commits f2f1394c and 44242c20 passed the final check. No conflicts. CI passed on the head commit. The card's design is unchanged.

<!-- comment 2026-11-29T01:02:21.194Z -->

Pull request #456 merged: Start queued reviews ahead of queued ships and runs https://github.com/naeemba/dashboard/pull/456
