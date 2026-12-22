---
id: 59e95590-0bd3-4d99-83c6-f4acdc868483
title: "Audit 1: lint String(error) outside the failure files, and fix board-view.ts"
column: Done
order: 16.333333333333332
priority: high
parent: null
branch: work-board-card-59e95590-0bd3-4d99-83c6-f4a
pullRequest: 274
createdAt: 2026-11-09T15:32:54.731Z
updatedAt: 2026-11-09T20:55:29.642Z
finishedAt: 2026-11-09T20:55:29.642Z
---

eslint no-restricted-syntax refuses String(error) outside failure.ts and failure-line.ts. Fix the two in board-view.ts to go through failureText, and drop its exemption. Replaces the grep in errors-rule-1.

From the CLAUDE.md audit, docs/workflow/claude-md-audit.md (card fad098f2). The rule stays in CLAUDE.md until card 13 deletes it.

<!-- comment 2026-11-09T16:05:43.652Z -->

Shipped in #274: eslint refuses String(error) and ${error} outside failure.ts and failure-line.ts, pinned in eslint.config.test.ts. board-view.ts now prints through failureText, so its exemption is gone. The CLAUDE.md line stays, minus the board-view exemption, for Audit 13 to delete.

<!-- comment 2026-11-09T20:55:29.642Z -->

Pull request #274 merged: Lint String(error) outside the failure files, and fix board-view.ts https://github.com/naeemba/dashboard/pull/274
