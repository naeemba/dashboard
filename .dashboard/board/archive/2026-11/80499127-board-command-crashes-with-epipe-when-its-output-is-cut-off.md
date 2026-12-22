---
id: 80499127-6541-441d-96db-8bccc4828a83
title: board command crashes with EPIPE when its output is cut off (| head)
column: Done
order: 639
priority: low
parent: null
branch: board-command-crashes-with-epipe-when-its-o
pullRequest: 308
createdAt: 2026-11-16T11:32:09.992Z
updatedAt: 2026-11-16T12:07:57.117Z
finishedAt: 2026-11-16T12:07:57.117Z
---

Seen 2026-11-16: `board list | head` and `board show <id> | head` throw an unhandled 'write EPIPE' with a Node stack trace (board-cli-entry.js). A closed stdout should end the command quietly with exit 0, like any Unix tool. Handle EPIPE on stdout in board-cli-entry.ts, check the pane/session command entries for the same bug, and add a test. Do not bump the version.

<!-- comment 2026-11-16T11:50:22.746Z -->

From main-dashboard: tests must be Windows-safe. Run pnpm test, typecheck and lint.

<!-- comment 2026-11-16T11:55:17.108Z -->

Pull request #308 opened: End the commands quietly when their output is cut off (| head) https://github.com/naeemba/dashboard/pull/308

<!-- comment 2026-11-16T12:07:06.930Z -->

PR #308 review loop converged in 2 rounds, ready to merge. Merged main in first to fix a conflict in this card's file (ce622709). Round 1 found 2 issues and fixed both in 41c5bf92. Round 2 confirmed both fixes and left 0 open threads. CI passed 5 of 5 checks on head 41c5bf92.

<!-- comment 2026-11-16T12:07:57.093Z -->

Pull request #308 merged: End the commands quietly when their output is cut off (| head) https://github.com/naeemba/dashboard/pull/308
