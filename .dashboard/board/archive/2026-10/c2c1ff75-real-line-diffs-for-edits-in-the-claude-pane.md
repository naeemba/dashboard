---
id: c2c1ff75-000d-4670-b34b-6bfdcb457fe0
title: Real line diffs for edits in the Claude pane
column: Done
order: 82
priority: medium
parent: null
branch: work-board-card-c2c1ff75-000d-4670-b34b-6bf
pullRequest: 110
updatedAt: 2026-10-31T22:53:44.987Z
finishedAt: 2026-10-31T22:53:44.987Z
---

Pane: chat-tools.ts:28 trims a common prefix and suffix, so two far-apart edits in one call show everything between them as changed. Use a proper line diff (no new dependency if a small LCS does it). Size S.

<!-- comment 2026-10-31T22:53:44.987Z -->

PR #110: Edit and MultiEdit diffs in the Claude pane now use a line LCS, so far-apart changes show apart with a skipped-lines row between them. Version 2.15.0.
