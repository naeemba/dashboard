---
id: fd39d82b-02c2-48f3-91ab-41ee4c8d430e
title: "Manager: each project's row becomes a fleet row of workers, cards and pull requests"
column: Done
order: 592
priority: medium
parent: null
branch: manager-each-project-s-row-becomes-a-fleet
pullRequest: 695
createdAt: 2026-12-21T13:21:16.765Z
updatedAt: 2026-12-21T16:14:46.373Z
finishedAt: 2026-12-21T16:14:46.373Z
---

Card 6 of the manager redesign (research on card a6f82c29, concepts A/B mockups there).

Want: each project's row reads at a glance: workers by state (working, paused, asking, idle) as glyphs, Todo/Doing/Review card counts, its open pull requests with their check glyphs, 5-hour tokens, and the age and kind of its last event. Seven projects fit in seven lines. Enter and the existing open/close of a project's panes keep working; arrows walk it as today (conventions-rule-1). The counts and glyph choice in a shared module with a test (workflow-rule-2). Screenshots via scripts/performance/screenshot.mjs. Docs: docs/manager/README.md.

<!-- comment 2026-12-21T15:53:19.755Z -->

Pull request #695 opened: Make each manager project row a fleet line https://github.com/naeemba/dashboard/pull/695

<!-- comment 2026-12-21T15:53:41.946Z -->

Pull request #695 opened: Make each manager project row a fleet line https://github.com/naeemba/dashboard/pull/695

<!-- comment 2026-12-21T16:13:52.091Z -->

Review loop converged in 3 rounds, CI green on the head commit: ready to merge. Fixed: PR column width and row overflow on narrow windows, last event no longer jumps to every open PR after a restart and counts only worker panes, comment/README cleanups. Rejected one nit (12rem name cap). Nothing open.

<!-- comment 2026-12-21T16:14:46.335Z -->

Pull request #695 merged: Make each manager project row a fleet line https://github.com/naeemba/dashboard/pull/695
