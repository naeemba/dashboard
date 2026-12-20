---
id: ef2ffd89-973b-4b03-bc1d-3dc86388247d
title: One answer to whether a pane is busy, not three
column: Done
order: 48
priority: medium
parent: null
pullRequest: 55
updatedAt: 2026-09-20T10:52:35.468Z
finishedAt: 2026-09-20T10:52:35.468Z
---

The command screen types on top of a pane that is already running something.

Three things answer "is this pane busy" and they disagree. paneIsBusy in src/ship.ts reads the pty's foreground process, and a ship asks this one. paneUse in src/pane.ts builds busy from isRinging plus looksBusy, which scrapes the pane's screen for an agent's spinner, and freePaneIndex in src/free-pane.ts picks the pane a command lands in from that. workingPanes is the third and is not redundant — only the screen can tell an agent still working from one waiting on you.

What it costs: run npm run dev in terminal 1. Ship a card and the ship skips that pane, correctly. Then open the command screen and send a line to every project. looksBusy finds no spinner, freePaneIndex hands back terminal 1, and the line is typed on top of the running dev server.

The divergence predates PR 52. That PR made the ship's half read the process table, which is the accurate half, and left the other alone — so the fix is to move the command screen's pick onto the same reading rather than to add a fourth answer. The catch is that paneIsBusy lives in main and reads a pty while the command screen picks in the renderer, so whatever carries the answer across the wire is the work.

Issue: https://github.com/naeemba/dashboard/issues/53
Review: https://github.com/naeemba/dashboard/pull/52

<!-- comment 2026-09-19T14:58:50.627Z -->

No review worktree: not removed: Command failed: git worktree remove /Users/sharp/workspace/personal/dashboard.worktrees/one-answer-to-whether-a-pane-is-busy-not-th
fatal: '/Users/sharp/workspace/personal/dashboard.worktrees/one-answer-to-whether-a-pane-is-busy-not-th' contains modified or untracked files, use --force to delete it

<!-- comment 2026-09-20T10:52:35.468Z -->

PR #55 merged 19 Sep. paneIsBusy moved to pane-reading.ts and the renderer asks it over panes:read, so the ship, the command screen and the close all read the same answer.
