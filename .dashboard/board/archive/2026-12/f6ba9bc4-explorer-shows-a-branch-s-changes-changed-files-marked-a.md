---
id: f6ba9bc4-d585-44d0-8fe6-6d60a0832b09
title: "Explorer shows a branch's changes: changed files marked, a diff in the viewer, line comments sent to the worker"
column: Done
order: 779
priority: medium
parent: null
branch: explorer-shows-a-branch-s-changes-changed-f
pullRequest: 781
assignee: benyamin chehrazi
agent: terminal 2
createdAt: 2026-12-25T12:41:55.549Z
updatedAt: 2026-12-25T17:33:13.308Z
finishedAt: 2026-12-25T17:33:02.501Z
---

Benyamin (2026-12-25), modelled on T3 Code's Changes panel, mixed into the drawer's Explorer rather than a separate screen.

Want:
- Explorer can show the project checkout or any worker's worktree (a row/key picks which; a worker pane's worktree is the default when one is focused).
- Changed files vs the base branch are marked in the tree (added/modified/deleted, coloured like VS Code), with +/- line counts; a 'Changed only' toggle narrows the tree to them. The branch name, its open PR and CI, and the total +N -M head the Explorer, as in T3 Code's panel.
- Opening a changed file shows its diff in the existing viewer (Files tab), unified, old/new line numbers; keys walk hunks.
- Comment on a line or a selected range of the diff (keyboard first: a key on the line opens a comment box; mouse: a + in the gutter). Comments are listed per file and kept until sent.
- 'Send to agent' types every comment, with file:line and the quoted lines, into that worktree's worker pane (pane send), so the person talks it through there; with no worker, it offers to start one on the worktree. Sent comments are marked as sent.
- An 'Open in VS Code' row/key opens the worktree (or the file at its line) in VS Code (code CLI), hidden when code is not installed.
- Decisions in modules with tests (diff parse, comment-to-message), keyboard first, help.ts and docs/drawer updated, screenshots per the workflow.

Docs: docs/drawer/README.md.

<!-- comment 2026-12-25T13:16:47.732Z -->

Pull request #781 opened: Explorer shows a branch's changes, with comments sent to its agent https://github.com/naeemba/dashboard/pull/781

<!-- comment 2026-12-25T13:17:06.123Z -->

Pull request #781 opened: Explorer shows a branch's changes, with comments sent to its agent https://github.com/naeemba/dashboard/pull/781

<!-- comment 2026-12-25T17:33:02.380Z -->

Pull request #781 merged: Explorer shows a branch's changes, with comments sent to its agent https://github.com/naeemba/dashboard/pull/781

<!-- comment 2026-12-25T17:33:13.097Z -->

Pull request #781 merged: Explorer shows a branch's changes, with comments sent to its agent https://github.com/naeemba/dashboard/pull/781
