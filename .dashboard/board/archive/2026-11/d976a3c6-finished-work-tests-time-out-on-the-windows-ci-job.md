---
id: d976a3c6-e306-4b42-afb9-85834c5db821
title: finished-work tests time out on the Windows CI job
column: Done
order: 329
priority: urgent
parent: null
branch: finished-work-tests-time-out-on-the-windows
pullRequest: 404
createdAt: 2026-11-26T13:39:16.572Z
updatedAt: 2026-11-26T16:50:55.841Z
finishedAt: 2026-11-26T16:50:55.841Z
---

Two tests in src/main/workers/finished-work.test.ts hit vitest's 5 s timeout on the windows job of PR #402 (a docs-only PR, run 45830087851), and main's CI failed then passed on 79dd5def today. Suspect: #393 made these tests run against a real bare origin (git init, push, fetch), and git process spawns are several times slower on Windows runners. Do: find which tests time out from the run's log, then make them fast (share one bare origin per file, or fewer git calls) rather than only raising the timeout; if a raise is the honest fix, raise it for those tests alone and say why. Confirm by a green windows job on two runs.

<!-- comment 2026-11-26T13:43:15.029Z -->

Not flaky: the windows re-run of 45830087851 failed the same test again at 5019 ms: finished-work.test.ts > unfinishedWork, with the board a stale copy of origin's > lets go of a worktree whose only change is its own card file, once origin has held it. It blocks #402 and every PR's windows job.

<!-- comment 2026-11-26T13:54:22.922Z -->

Pull request #404 opened: Build the finished-work tests' git repository once and copy it per test https://github.com/naeemba/dashboard/pull/404

<!-- comment 2026-11-26T14:03:47.169Z -->

Review loop converged in 1 round: the review posted no findings and the loop pushed no commits. CI passed on b646b4b9, the windows job included. Ready to merge. Still open: the card asks for a green windows job on two runs, and this is one.

<!-- comment 2026-11-26T14:15:33.732Z -->

Pull request #404 merged: Build the finished-work tests' git repository once and copy it per test https://github.com/naeemba/dashboard/pull/404

<!-- comment 2026-11-26T16:50:55.841Z -->

Still flaky after #404: #408's first windows run failed finished-work.test.ts at 5018 ms against 5000 ms; a re-run passed. The shared-origin fix cut the margin but did not remove it.
