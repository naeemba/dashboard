---
id: 5c1e86d4-6467-41fb-8d3c-769d41471178
title: Lint the process boundaries between src/main, src/renderer and src/shared
column: Done
order: 107
priority: medium
parent: null
branch: work-board-card-5c1e86d4-6467-41fb-8d3c-769
pullRequest: 134
updatedAt: 2026-11-01T01:44:36.488Z
finishedAt: 2026-11-01T01:44:36.488Z
---

src refactoring audit, step 3. Plan: /tmp/claude-1000/src-audit.md (section 'Step 3').

<!-- comment 2026-11-01T01:44:36.488Z -->

PR #134: eslint rules keep imports on their process side (main, renderer, preload, shared), pinned by eslint.config.test.ts. 3 review rounds, 6 threads fixed; merged main, version 2.32.8.
