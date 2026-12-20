---
id: d80ab5c0-a82a-4d09-8d76-dd505e70967f
title: Move src into process and feature folders, no behaviour change
column: Done
order: 101
priority: medium
parent: null
branch: work-board-card-d80ab5c0-a82a-4d09-8d76-dd5
pullRequest: 131
updatedAt: 2026-11-01T00:54:48.764Z
finishedAt: 2026-11-01T00:54:48.764Z
---

src refactoring audit, step 1. Plan: /tmp/claude-1000/src-audit.md (section 'Step 1').

<!-- comment 2026-11-01T00:46:14.518Z -->

PR #131: src moved into src/<process>/<feature>/ (337 pure renames, then imports, build entries, docs). Tests 132 files / 1819 pass before and after; tsc, eslint clean; npm run package builds. Version 2.32.2.

<!-- comment 2026-11-01T00:54:48.764Z -->

Shipped in PR #131: moved src files into per-process folders; review loop round 1 added the placement note for modules nothing runs. Merged after green CI.
