---
id: 24eb9af2-6b5e-4966-8c4c-56cdf3fc0946
title: "Board search shows enough to pick a card: column, priority, PR, age and a preview"
column: Done
order: 735
priority: high
parent: null
branch: board-search-shows-enough-to-pick-a-card-co
pullRequest: 731
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-22T21:50:01.898Z
updatedAt: 2026-12-23T00:52:48.470Z
finishedAt: 2026-12-23T00:52:48.470Z
---

User, 2026-12-23, of the / search dialog: "this is for finding card, nothing useful in it." Today it lists titles with a cut-off column name, every card at once in no useful order.

Want:
1. Each result row: title, column chip, priority, branch or PR number, last changed.
2. Opened with nothing typed: live cards first (Doing, Review, Todo, Backlog), then recent Done/Cancelled, not 700 in a heap.
3. A preview of the highlighted card's description beside the list.
4. Built on the shared dialog frame card.

<!-- comment 2026-12-23T00:27:42.642Z -->

Overlap check: #730 (milestones) shares board-view.ts openSearch, but only adds a line in its .then block; this card changes the searchOverlay options object. Both append to docs/board/history.md. Going on.

<!-- comment 2026-12-23T00:29:46.283Z -->

Pull request #731 opened: Board search shows column, priority, age, pull request and a preview https://github.com/naeemba/dashboard/pull/731

<!-- comment 2026-12-23T00:51:42.896Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed 7 (matched line first in preview, keydown on frame, fixed-height split dialog, one chip size, rename to pullRequestOrBranch, cut a comment, createdAt fallback test); round 2 fixed 1 nit (typing after a click on the preview reaches the box). Main merged in cleanly (07e88b0a0). CI green on the head commit. Nothing open.

<!-- comment 2026-12-23T00:52:48.309Z -->

Pull request #731 merged: Board search shows column, priority, age, pull request and a preview https://github.com/naeemba/dashboard/pull/731
