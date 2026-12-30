---
id: acf700dd-8a62-44ff-9bff-92bb6deaec42
title: "[Improve] The 5-second review sweep no longer reads whole boards of worktrees"
column: Done
order: 842
priority: high
milestone: v3
parent: null
branch: improve-the-5-second-review-sweep-no-longer
pullRequest: 864
assignee: Naeem Baghi
agent: terminal 7
createdAt: 2026-12-30T14:29:13.746Z
updatedAt: 2026-12-30T15:41:53.007Z
finishedAt: 2026-12-30T15:41:53.007Z
---

- Now: 19% of the main process's work is reading boards, and 77% of that is one sweep every 5 s. For one card's pull request number it reads the whole board in each worktree, and the project's board, each time. #849 and #850 fixed the re-parsing, but every sweep still looks at every card file of every board.
- Better: read only the one card's file in a worktree, and a project's board only when its folder changed.
- Done when: that holds, with before and after numbers in `docs/performance/history.md`.
- Order: "The app starts no review of its own" (3b0d72b0) later changes the same file, so this card merges first.
- Where: `run` in `src/main/ship/review-flow.ts`
- Found in: a 20-minute CPU recording of the installed app at v3.0.0-alpha.2 with real projects, on 2026-12-30. The main process was busy 8.9% of the time.

<!-- comment 2026-12-30T14:48:00.120Z -->

Opened https://github.com/naeemba/dashboard/pull/864 (commit 62d8f2acc). The review sweep reads only the card's own file in a worktree (peekCard) and a project's board only when its folder changed (boardsWhenChanged). One idle sweep, 4 cards in 2 projects on copies of this 861-card board: 5,166 -> 18 files and folders checked, 18 -> 4 files read, 37 -> 3 ms median (load 17-27, times rough). Numbers in docs/performance/history.md, reasoning in board-decision-36. pnpm check passes. Behaviour change for the reviewer: a project card file an editor saves in place is not noticed by the sweep until something else on that board changes, so a card hand-edited to Done keeps its worktree until then. Not measured in the installed app, which needs a rebuild and restart. Left out, not carded: boardFoldersInUse still lists worktree folders nothing seems to read in rounds; the sweep may not need a worktree's pull request number at all.

<!-- comment 2026-12-30T14:48:05.307Z -->

Ship passed: PR #864 is open and pnpm check passes: an idle review sweep now checks 18 files and folders instead of 5,166. It needs a human review, because the sweep no longer notices a card file an editor saves in place until something else on that board changes.

<!-- comment 2026-12-30T14:48:56.176Z -->

Pull request #864 opened: [Improve] Stop the review sweep reading whole boards https://github.com/naeemba/dashboard/pull/864

<!-- comment 2026-12-30T15:40:10.641Z -->

Review of #864 converged, ready to merge. 2 rounds, 8 findings fixed, 0 rejected, none open. CI passes on a19e655fa; the windows check failed once and passed on a rerun: a timing race in pane-host-older.test.ts (write EPIPE), a file this pull request does not touch. Added in review: before the sweep removes a worktree or moves a card into Review it reads the board again, and does neither if the card moved. The before and after numbers in docs/performance/history.md are from before the review fixes and were not measured again.

<!-- comment 2026-12-30T15:41:53.007Z -->

Pull request #864 merged: [Improve] Stop the review sweep reading whole boards https://github.com/naeemba/dashboard/pull/864
