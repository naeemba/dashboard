---
id: a28da61b-64d4-4149-9e90-e8d61be4a461
title: Split board.test.ts by describe block
column: Done
order: 105
priority: medium
parent: null
branch: work-board-card-a28da61b-64d4-4149-9e90-e8d
pullRequest: 137
updatedAt: 2026-11-01T01:37:25.799Z
finishedAt: 2026-11-01T01:37:25.799Z
---

src refactoring audit, step 7. Plan: /tmp/claude-1000/src-audit.md (section 'Step 7').

<!-- comment 2026-11-01T01:37:25.639Z -->

PR #137: board.test.ts split into board.columns.test.ts and board.tree.test.ts, shared builders in test-board.ts. 829 -> 261/366/209 code lines, 169 tests either way.

<!-- comment 2026-11-01T01:37:25.799Z -->

Shipped in PR #137: board.test.ts split, shared board test builder reused in board-state.test.ts.
