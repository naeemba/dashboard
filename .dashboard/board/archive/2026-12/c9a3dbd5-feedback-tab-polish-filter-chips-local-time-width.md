---
id: c9a3dbd5-2924-465b-a813-5bb5aa2c4f50
title: "Feedback tab polish: filter chips, local time, width"
column: Done
order: 457
priority: low
parent: null
branch: feedback-tab-polish-filter-chips-local-time
pullRequest: 540
createdAt: 2026-12-03T14:04:41.481Z
updatedAt: 2026-12-04T12:26:17.364Z
finishedAt: 2026-12-04T12:26:17.364Z
---

Follow-up from PR #530 screenshots: the filter line 'level all (L) · kind all (K) · project all (P)' is plain dim text, make it chips; the expanded entry shows raw ISO time (2026-12-03T13:12:17.799Z), show local time; the list stops at ~2/3 of the width, decide whether to widen.

<!-- comment 2026-12-04T12:07:17.231Z -->

Pull request #540 opened: Feedback section: filter chips, local time, rows span the section https://github.com/naeemba/dashboard/pull/540

<!-- comment 2026-12-04T12:25:38.363Z -->

Review loop: 1 round, converged, ready to merge. Fixed 2 below-floor findings (queues-view.ts imports feedback-queues.css itself; reworded the manager.css/feedback-queues.css comments) in aaf902e8, 78be010e. Nothing open, no conflicts, CI green on the head commit.

<!-- comment 2026-12-04T12:26:17.337Z -->

Pull request #540 merged: Feedback section: filter chips, local time, rows span the section https://github.com/naeemba/dashboard/pull/540
