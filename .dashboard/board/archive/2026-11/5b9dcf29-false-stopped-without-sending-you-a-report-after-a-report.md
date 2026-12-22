---
id: 5b9dcf29-5258-4dbb-b469-623299c251b0
title: False 'stopped without sending you a report' after a report read seconds before (third time)
column: Done
order: 16.676616915422887
priority: high
parent: null
branch: false-stopped-without-sending-you-a-report
pullRequest: 489
createdAt: 2026-11-29T20:47:44.580Z
updatedAt: 2026-11-29T23:53:15.782Z
finishedAt: 2026-11-29T23:53:15.782Z
---

Found in the 2.62.0 retro (2026-11-30). kamandsystem: main got 'kamandsystem-terminal-2 in pane 1:1 ... has stopped without sending you a report' at 10:37:39, after reading that worker's SendMessage ('PR #89 ... ready for you to merge') at 10:37:21; again 11:14:12 for pane 1:2 whose report came 11:13:53. Both after a review-loop or conflict-fix run in the pane. Earlier fixes: #241 (b49472d3) and #265 (dd3723b7) - read them first; this is the same notice failing a third way. Unverified guess: a report sent from a review run's session in the pane is not matched by heard() in src/main/workers/session-requests.ts. Ask: find why, fix it where every report is recorded, and a test for a report read about 15 s before the Stop. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T21:13:26.937Z -->

Root cause: a report main read mid-turn is folded into its turn as a queued command, which the SDK streams only under --replay-user-messages, so heard() (fed from the stream origin) never ran for it. Now heard from main's UserPromptSubmit hook (reports-heard.ts), which runs for both deliveries; the stream path is deleted. PR #489.

<!-- comment 2026-11-29T21:13:51.308Z -->

Pull request #489 opened: Hear a worker's report from main's prompt hook, so one read mid-turn is not told as no report https://github.com/naeemba/dashboard/pull/489

<!-- comment 2026-11-29T23:52:39.324Z -->

Review loop: converged, ready to merge. 1 round; 2 findings addressed, 0 rejected: [low] followPullRequests now runs as main receives the report, before its merge - recorded in docs/board/decisions.md that the timer catches the merge (0f138b28); [nit] mid-turn stop test comment reworded to the path it covers (ce01617b). No conflicts, CI green on head 0f138b28.

<!-- comment 2026-11-29T23:53:15.752Z -->

Pull request #489 merged: Hear a worker's report from main's prompt hook, so one read mid-turn is not told as no report https://github.com/naeemba/dashboard/pull/489
