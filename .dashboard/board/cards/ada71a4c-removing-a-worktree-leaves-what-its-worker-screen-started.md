---
id: ada71a4c-b6c1-4edf-a987-bf83f05ce966
title: Removing a worktree leaves what its worker screen started running
column: Backlog
order: 138
priority: medium
parent: null
createdAt: 2026-12-31T09:13:16.078Z
updatedAt: 2026-12-31T09:13:16.079Z
---

**[medium]** [out-of-scope] A worker screen that goes without its pane closing still leaves its programs running.

These scopes are only read by `pane.close` and `project.close`. Removing a worktree ends the screens in it another way: `worktree-keeper.ts`'s `remove` kills the shells and calls `closeScreensIn`, the pane stays open as a plain shell, and no scope is stopped.

Remove a card's worktree while its worker's detached test loop runs, and the loop goes on in a deleted folder. The pane now counts as free, so the next card shipped can land in it. `pane.restart` then stops the old shell's scope but not the screen's, so the loop runs beside the new worker until that pane is closed. That is the symptom this change fixes for a release.

Now that the scopes are recorded per pane, they could be stopped wherever a screen is let go of (`forget` in `screen-workers.ts`, which `drop`, `closeIn` and a new start all go through), with the shell's scope stopped in the removal too.

Issue: https://github.com/naeemba/dashboard/issues/870
Review: https://github.com/naeemba/dashboard/pull/869#discussion_r5107745805
