---
id: 195ef924-ec8f-44b5-87ed-6e124f1bb758
title: "Audit 2: test that every input and textarea gets dir = 'auto'"
column: Done
order: 16.323383084577113
priority: high
parent: null
branch: work-board-card-195ef924-ec8f-44b5-87ed-6e1
pullRequest: 273
createdAt: 2026-11-09T15:32:54.871Z
updatedAt: 2026-11-09T20:55:26.746Z
finishedAt: 2026-11-09T20:55:26.746Z
---

A vitest test counts createElement('input')/('textarea') and dir = 'auto' in src/ and fails when they differ: conventions-rule-2's two grep lines as code.

From the CLAUDE.md audit, docs/workflow/claude-md-audit.md (card fad098f2). The rule stays in CLAUDE.md until card 13 deletes it.

<!-- comment 2026-11-09T16:01:22.295Z -->

Shipped in #273: text-direction.test.ts fails pnpm test when an input or textarea in src/ is created without its own dir = 'auto'; docs/conventions points at it. CLAUDE.md line left for Audit 13.

<!-- comment 2026-11-09T20:55:26.746Z -->

Pull request #273 merged: Test that every input and textarea gets dir = 'auto' https://github.com/naeemba/dashboard/pull/273
