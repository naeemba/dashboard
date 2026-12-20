---
id: 5c82b571-0588-4990-a939-a7a96575e2ad
title: Bring the README and its screenshots up to date
column: Done
order: 350
priority: medium
parent: null
branch: bring-the-readme-and-its-screenshots-up-to
pullRequest: 425
createdAt: 2026-11-27T14:57:30.723Z
updatedAt: 2026-11-27T19:28:35.622Z
finishedAt: 2026-11-27T19:28:35.622Z
---

User's ask, 2026-11-27. README.md is stale: it still describes dispatch as node "$DASHBOARD_SESSION" claim/run/list/release, and its four screenshots in docs/screenshots/ (terminals, board, notes, manager) date from 7a132abf, 2026-10-31.

README: describe the app as it is now, reading docs/README.md's index and each feature README by grep: the Claude screen main and workers, pane start and the pool (cap per project and total, queue, workers popup), board ship and review loops with pr land, the project browser (its own sign-ins, the browser command, the per-site proxy), notes, manager, usage, settings, window opacity, updates. Keep it short and point to docs/ for detail; never invent a feature, check each against the code or docs.

Screenshots: retake them from a demo setup, never the user's running app or real projects (made-up projects, a seeded board, notes and a conversation, a few workers), as 7a132abf did; scripts/performance/demo-instance.mjs starts a separate demo instance, use or extend it. Never quit, kill or restart the running Dashboard. Replace the four, and add the workers popup with a queue if it shows something new. Keep PNG sizes reasonable. Check each picture by looking at it before committing.

<!-- comment 2026-11-27T15:13:33.998Z -->

Pull request #425 opened: Bring the README and its screenshots up to date https://github.com/naeemba/dashboard/pull/425

<!-- comment 2026-11-27T19:26:53.019Z -->

Review loop converged in 1 round: the review posted no findings, no fix commits, no conflict with main, nothing blocked on a person. CI passed on the head commit. Converged, ready to merge.

<!-- comment 2026-11-27T19:28:35.548Z -->

Pull request #425 merged: Bring the README and its screenshots up to date https://github.com/naeemba/dashboard/pull/425
