---
id: 3b0d72b0-7e40-4470-9a03-937774fa8fd8
title: The app starts no review of its own
column: Done
order: 848
priority: high
milestone: v3/column workflows
parent: null
branch: the-app-starts-no-review-of-its-own
pullRequest: 868
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-30T14:25:00.269Z
updatedAt: 2026-12-31T10:01:04.857Z
finishedAt: 2026-12-31T10:01:04.857Z
---

Part 2 of 3 of "the app has no process of its own", split on 2026-12-30. The person decided: a review is a column's instruction, and the app has none of its own.

## Done when

- 30 (its second half). The setting for automatic reviews (review.autoLoop) is gone: a review is a column's instruction.
- The app never starts `/pr-loop` or `/mr-loop`, or any other review of its own, and nothing it says to an agent names them. The check that they are installed goes too.
- `review.autoMerge` and `autoMerge` in projects.yaml are gone, as they switch nothing without that review. A settings file or projects.yaml that still has a removed setting opens as before.
- `board review` and the board_review tool are gone.
- A finished card's worktree is still cleaned up as today: that code sits beside the review and stays.
- A Review column with an instruction runs it as before.

## Not included

What Ship and pull requests do by a column's name: part 3.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29.

## After

The app names no skill in what it tells an agent (part 1).

<!-- comment 2026-12-31T09:06:38.209Z -->

Built in commit ce4f8d7c2, pull request https://github.com/naeemba/dashboard/pull/868 into main, marked as needing a human review because it is large (209 files, +1302/-6229, mostly deletion).

Gone: every review the app started itself and the installed check, review.autoLoop, review.autoMerge, the Review settings section, autoMerge in projects.yaml, board review, the board_review tool and the card.review action. Old files with those keys still open, and the values do nothing. A review waiting in a saved queue is dropped, the rest of the queue stays. A shipped card's agent now waits on CI itself. Worktree cleanup is kept, in src/main/ship/finished-worktree-sweep.ts. A Review column with an instruction still runs it; one without starts nothing. Reasoning: ship-decision-12.

Checked: pnpm check passed locally (9579 tests). Breaking the Review column, both old-file cases and the worktree removal on purpose failed the matching tests. CI on the pull request was not waited for.

Before merging: a project that relied on the automatic review gets none until its Review column has an instruction. The installed app needs a rebuild and restart.

<!-- comment 2026-12-31T09:06:41.977Z -->

Ship passed: Pull request #868 removes the app's own review, its settings, board review and the board_review tool; pnpm check passes locally, CI was not waited for. It needs a human review, and a project gets no review until its Review column has an instruction.

<!-- comment 2026-12-31T09:07:37.864Z -->

Pull request #868 opened: [Feature] Start no review of the app's own https://github.com/naeemba/dashboard/pull/868

<!-- comment 2026-12-31T10:00:11.944Z -->

Converged, ready to merge. One review round: 5 low or nit findings, all fixed, none open. After it: three worktree tests fixed for Windows (af0d33869), and main merged in with one conflict in src/main/core.ts, both sides kept (59a0da258). CI passes on 59a0da258. One small behaviour change from the round: worktree cleanup now reads the pull request number only from the project's board, so a finished card with no number there keeps its worktree until it is removed from the worktree list.

<!-- comment 2026-12-31T10:01:04.857Z -->

Pull request #868 merged: [Feature] Start no review of the app's own https://github.com/naeemba/dashboard/pull/868
