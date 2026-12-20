---
id: e8fd1d39-a94b-47fe-855a-437a3cf03aa9
title: Main's CI fails the source scan test on input.test.ts and read-once.test.ts
column: Done
order: 386
priority: medium
parent: null
branch: main-s-ci-fails-the-source-scan-test-on-inp
pullRequest: 473
createdAt: 2026-11-29T01:51:56.833Z
updatedAt: 2026-11-29T02:09:43.353Z
finishedAt: 2026-11-29T02:09:43.353Z
---

source-files.test.ts (read the code through codeOf, except the named ones) now also finds src/main/actions/input.test.ts (#467) and src/main/app/read-once.test.ts, which read source text raw. Main's CI fails on 60f6c9cd and every PR merged with main inherits the failure, hiding real ones. Fix: read them through codeOf, or name them in the exempt list with a reason. Issue: https://github.com/naeemba/dashboard/issues/470 Review: https://github.com/naeemba/dashboard/pull/464#issuecomment-7249062264

<!-- comment 2026-11-29T01:55:56.861Z -->

Main: route both files through codeOf/sourceFiles from src/main/testing/source-files.ts; the exempt list is only for a scan that truly must see comments. Before pushing, run source-files.test.ts against current origin/main so any other raw reader that landed meanwhile is caught too; #461 (open) is fixing its own raw reader on its branch. Small PR, land fast: every open PR's CI is red on this.

<!-- comment 2026-11-29T01:59:49.625Z -->

Overlap: #461 (Tests wait on what they wait for) changes src/main/app/read-once.test.ts with the same codeOf swap, line for line, so the two merge clean. No other open PR touches input.test.ts, read-once.test.ts or source-files.ts. Fix committed locally (both files through codeOf; source-files, input and read-once tests pass), not pushed yet.

<!-- comment 2026-11-29T02:05:33.039Z -->

Pull request #473 opened: Read the isFilledText and readOnce scans through codeOf https://github.com/naeemba/dashboard/pull/473

<!-- comment 2026-11-29T02:09:40.780Z -->

Pull request #473 merged: Read the isFilledText and readOnce scans through codeOf https://github.com/naeemba/dashboard/pull/473

<!-- comment 2026-11-29T02:09:43.353Z -->

Review loop on #473: converged, ready to merge. 1 round, 0 findings, no fix commits, no conflicts with main; CI green on the head commit.
