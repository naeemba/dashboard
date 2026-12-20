---
id: 4862fe16-89f4-4428-a975-8e8ede5e9e8e
title: Merge the two slug helpers in dispatch.ts and ship.ts
column: Done
order: 106
priority: medium
parent: null
branch: work-board-card-4862fe16-89f4-4428-a975-8e8
pullRequest: 135
updatedAt: 2026-11-01T01:40:05.176Z
finishedAt: 2026-11-01T01:40:05.176Z
---

src refactoring audit, step 9. Plan: /tmp/claude-1000/src-audit.md (section 'Step 9').

<!-- comment 2026-11-01T01:25:52.331Z -->

PR #135: dispatch.ts calls ship.ts's exported slug; branch cut kept in branchSlug. 3 pinning tests added, 1821 tests pass.

<!-- comment 2026-11-01T01:40:05.176Z -->

Shipped in PR #135: one slug rule in src/shared/app/slug.ts, imported by main and renderer (chat export included). Version 2.32.7.
