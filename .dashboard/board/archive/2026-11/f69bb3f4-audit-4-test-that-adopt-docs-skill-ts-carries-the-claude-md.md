---
id: f69bb3f4-b3a5-49cd-8a25-8c5c0ddd91f4
title: "Audit 4: test that adopt-docs-skill.ts carries the CLAUDE.md docs pattern"
column: Done
order: 16.33830845771144
priority: high
parent: null
branch: work-board-card-f69bb3f4-b3a5-49cd-8a25-8c5
pullRequest: 276
createdAt: 2026-11-09T15:32:55.203Z
updatedAt: 2026-11-09T20:55:32.348Z
finishedAt: 2026-11-09T20:55:32.348Z
---

A test that the docs paragraph in CLAUDE.md and the docs/README.md preamble appear in src/main/skills/adopt-docs-skill.ts. skills-decision-2.

From the CLAUDE.md audit, docs/workflow/claude-md-audit.md (card fad098f2). The rule stays in CLAUDE.md until card 13 deletes it.

<!-- comment 2026-11-09T16:09:45.358Z -->

Shipped in #276: src/main/skills/adopt-docs-skill.test.ts fails pnpm test when the CLAUDE.md docs rule or the docs/README.md preamble is no longer in ADOPT_DOCS_SKILL. The CLAUDE.md line stays for audit card 13.

<!-- comment 2026-11-09T20:55:32.348Z -->

Pull request #276 merged: Test that /adopt-docs carries the CLAUDE.md docs pattern https://github.com/naeemba/dashboard/pull/276
