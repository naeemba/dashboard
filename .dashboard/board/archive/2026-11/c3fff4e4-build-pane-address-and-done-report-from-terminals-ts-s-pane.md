---
id: c3fff4e4-ad2c-4ba7-aec8-c06f45de14e8
title: Build PANE_ADDRESS and DONE_REPORT from terminals.ts's pane-id pattern
column: Done
order: 402
priority: low
parent: null
branch: build-pane-address-and-done-report-from-ter
pullRequest: 484
createdAt: 2026-11-29T01:06:08.742Z
updatedAt: 2026-11-29T04:39:36.279Z
finishedAt: 2026-11-29T04:39:36.279Z
---

src/shared/workers/pane-link.ts:5 (PANE_ADDRESS) and src/shared/workers/done-report.ts:66 (DONE_REPORT) each spell the <slot>:<index> pane id out themselves instead of building it from the pattern in src/shared/panes/terminals.ts. Cost: if the id's spelling changes there, pane links and done-report parsing keep the old one and no test fails. Fix: export the pattern source from terminals.ts and build both from it. Issue: https://github.com/naeemba/dashboard/issues/463 Review: https://github.com/naeemba/dashboard/pull/460#discussion_r4729510491

<!-- comment 2026-11-29T04:16:38.923Z -->

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T04:21:25.205Z -->

Pull request #484 opened: Build PANE_ADDRESS and DONE_REPORT from terminals.ts's pane-id pattern https://github.com/naeemba/dashboard/pull/484

<!-- comment 2026-11-29T04:26:34.652Z -->

Review loop on #484: converged, ready to merge. 1 round, no fix commits, CI green on the head commit. One nit was rejected as out of scope: three test files outside this PR (session-requests.test.ts:455/:464, restore.test.ts:46) split pane ids by hand instead of calling paneFromId. It is tracked in issue #486. Step 1 printed: was ready.

<!-- comment 2026-11-29T04:38:33.110Z -->

Folded issue #486 into #484 (commit 2f18576e). session-requests.test.ts:455/:464 and restore.test.ts:46 now read pane ids through paneFromId; restore's openPanes fake is workersOfSlot, which production returns. A search of src found no other hand split (program-status.ts:95 splits a status body, not an id). The new pane-id-splits.test.ts fails a hand split anywhere under src. #486 is closed. CI is green on 2f18576e: converged, ready to merge.

<!-- comment 2026-11-29T04:39:36.215Z -->

Pull request #484 merged: Build PANE_ADDRESS and DONE_REPORT from terminals.ts's pane-id pattern https://github.com/naeemba/dashboard/pull/484
