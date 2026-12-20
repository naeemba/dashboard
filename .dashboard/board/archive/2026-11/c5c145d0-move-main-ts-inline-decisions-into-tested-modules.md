---
id: c5c145d0-5562-46b5-a1f7-b46524c6f710
title: Move main.ts inline decisions into tested modules
column: Done
order: 400
priority: medium
parent: null
branch: move-main-ts-inline-decisions-into-tested-m
pullRequest: 482
createdAt: 2026-11-28T21:36:58.649Z
updatedAt: 2026-11-29T03:55:35.689Z
finishedAt: 2026-11-29T03:55:35.689Z
---

Whole-app review 2026-11-29.
Problem: three branches sit untested in main.ts (about 510 code lines; drawer-ipc.ts:18 already notes main is at its ceiling). (1) settings keep (main.ts:159-165): when the pool drains (workers.cap or totalCap moved, capChanged) and when the browser proxy is swapped (proxyMoved). (2) attachPane (582-601): refuses 'was closed mid-ship' when `projects[slot] === undefined`, and maps a refused dispatch to `{ ok: false }`; review-flow.test.ts:417 stubs this rather than calling it. (3) followPullRequests (647-650): a report from the manager slot (or no slot) checks every open project; any other slot checks only its own. workflow-rule-2 (docs/workflow/hard-rules.md:37-48): 'a branch owes a test wherever it sits'.
What happens: someone tidies followPullRequests to use `projectIn(slot)` for every slot. projectIn answers the manager's own folder for MANAGER_SLOT, so a manager report asks only about that folder and the PR glyphs on every project board stop updating until the slow timer. No test fails. Likewise a new cap field added to settings.workers but not capChanged leaves queued work waiting after you raise it.
Root fix: `projectsToFollow(slot, projects)` beside pull-request-sweep.ts; `capMoved(previous, next)` beside proxyMoved in shared settings; the closed-project check and refused-to-ShipResult mapping into a ship-side attachPane that takes ports. main.ts keeps only the binding.
Deleted: the inline branches in main.ts.
Guard: a test for each: projectsToFollow (manager slot gives all, project slot gives its own), capMoved (each cap field), attachPane (closed slot refused, refused dispatch maps to ok:false). Can be split into three small PRs if wanted.
Files: src/main/main.ts, src/main/ship/, src/main/board/pull-request-sweep.ts, src/shared/settings/settings.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T03:29:28.891Z -->

Overlap check: #481 (unqueue queueId) and #464 (new-conversation refusedWhileWorking) both edit src/main/main.ts, in other areas: #481 the workers:unqueue handler (~line 698), #464 the registerChatSessions deps (~line 504, next to the heard -> followPullRequests call). This card edits main.ts settings keep (~159-165), attachPane (~582-601) and followPullRequests (~647-650). Expect at most a trivial merge; no shared logic.

<!-- comment 2026-11-29T03:36:22.211Z -->

Pull request #482 opened: Move main.ts's inline decisions into tested modules https://github.com/naeemba/dashboard/pull/482

<!-- comment 2026-11-29T03:54:42.303Z -->

Review loop: converged, ready to merge. 1 round (floor low), ended floor-addressed. Fixed 3 low/nit threads: the attach-pane closed-mid-ship test now asserts givePane never ran; attach-pane.ts added to docs/ship/README.md Files; the Caps alias dropped for WorkerCaps. Commits d42c4605, 7b92cd02, 67d0a095, all accepted by the final check. Nothing rejected, nothing open, no conflicts. CI passed on the head commit. Step 1 printed 'was ready'.

<!-- comment 2026-11-29T03:55:35.649Z -->

Pull request #482 merged: Move main.ts's inline decisions into tested modules https://github.com/naeemba/dashboard/pull/482
