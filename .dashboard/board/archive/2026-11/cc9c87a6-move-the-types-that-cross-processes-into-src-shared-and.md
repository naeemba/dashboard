---
id: cc9c87a6-2e96-4ff0-a144-397c27f6edc2
title: Move the types that cross processes into src/shared and split chat-rename.ts
column: Done
order: 102
priority: medium
parent: null
branch: work-board-card-cc9c87a6-2e96-4ff0-a144-397
pullRequest: 132
updatedAt: 2026-11-01T01:19:02.281Z
finishedAt: 2026-11-01T01:19:02.281Z
---

src refactoring audit, step 2. Plan: /tmp/claude-1000/src-audit.md (section 'Step 2').

<!-- comment 2026-11-01T01:10:36.820Z -->

PR #132: crossing types moved to src/shared (bridge.ts for bridge-carried, else owning shared module), chat-rename split, two tests moved. Boundary imports 58 -> 0; tests 132/1819 unchanged.

<!-- comment 2026-11-01T01:19:02.281Z -->

Shipped in PR #132: cross-process types moved into src/shared, chat-rename.ts split.
