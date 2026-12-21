---
id: 5fb1fd43-20c7-43a7-87fa-1529d1803377
title: "Manager: one status line replaces the overview tiles, led by the week's spend against the cap"
column: Done
order: 585
priority: medium
parent: null
branch: manager-one-status-line-replaces-the-overvi
pullRequest: 690
createdAt: 2026-12-21T13:20:48.842Z
updatedAt: 2026-12-21T14:46:45.725Z
finishedAt: 2026-12-21T14:46:08.459Z
---

Card 2 of the manager redesign (research on card a6f82c29, concept A). The user steers by the weekly figure (2026-12-21), so it leads.

Want: the four overview tiles become one line at the top: the week's share of the budget cap as a bar with its pace (the numbers `dashboard budget` prints), then the 5-hour figure, then worktrees out/dirty. The reading's age shows when it is stale ("reading 40m old", as budget says), so a green bar never hides a stale reading. The bar's rule (share, pace, stale) in a shared module with a test (workflow-rule-2). Screenshots via scripts/performance/screenshot.mjs. Docs: docs/manager/README.md.

<!-- comment 2026-12-21T14:33:19.876Z -->

Pull request #690 opened: Manager: one status line replaces the overview tiles, led by the week against the budget cap https://github.com/naeemba/dashboard/pull/690

<!-- comment 2026-12-21T14:33:40.373Z -->

Pull request #690 opened: Manager: one status line replaces the overview tiles, led by the week against the budget cap https://github.com/naeemba/dashboard/pull/690

<!-- comment 2026-12-21T14:45:32.642Z -->

Review loop: 1 round, converged, ready to merge. 5 low/nit threads fixed (docs for weekly-reading.ts, budget re-read wording, dirtySummary comment, no-redraw test on unchanged budget, shortAge moved to shared/app/age.ts), none rejected or open. CI green on head commit.

<!-- comment 2026-12-21T14:46:08.410Z -->

Pull request #690 merged: Manager: one status line replaces the overview tiles, led by the week against the budget cap https://github.com/naeemba/dashboard/pull/690

<!-- comment 2026-12-21T14:46:45.654Z -->

Pull request #690 merged: Manager: one status line replaces the overview tiles, led by the week against the budget cap https://github.com/naeemba/dashboard/pull/690
