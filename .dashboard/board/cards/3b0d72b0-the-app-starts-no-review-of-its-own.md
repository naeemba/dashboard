---
id: 3b0d72b0-7e40-4470-9a03-937774fa8fd8
title: The app starts no review of its own
column: Ship
order: 0
priority: high
milestone: v3/column workflows
parent: null
branch: the-app-starts-no-review-of-its-own
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-30T14:25:00.269Z
updatedAt: 2026-12-31T08:39:18.393Z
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
