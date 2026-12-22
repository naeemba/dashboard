---
id: ebbea8cf-ec60-4615-9204-811db47add3f
title: "Make the manager page readable: label every row and column"
column: Done
order: 16.039800995024876
priority: high
parent: null
branch: manager-page-legible
pullRequest: 65
createdAt: 2026-09-29T23:31:54.877Z
updatedAt: 2026-10-05T13:37:23.798Z
finishedAt: 2026-10-05T13:37:23.798Z
---

Worktree rows, terminal rows and the token columns have no headings; the week bars have no days; 'quiet' is unexplained; the confirm dialog stretches to full height.

<!-- comment 2026-09-29T23:44:34.684Z -->

Shipped in PR #65: column names over terminals and worktrees, named token figures, weekday letters, blank status for quiet panes, 'nothing waiting', box-drawing prompts skipped, title-first worktree rows, confirm dialog height and focus ring fixed. v1.6.0.

<!-- comment 2026-09-30T00:02:30.903Z -->

Also in PR #65: once a card's review has landed it in Done, the app removes its worktree (branch kept, never forced) as soon as no pane has a shell left in it. If git refuses over uncommitted files, the card says so and the worktree stays on the worktree list.
