---
id: b67c3db1-0b52-42bf-8df4-2459f34c4f6b
title: "Board and shared-tooling guards: catch writes through xargs, find -exec and time"
column: Done
order: 444
priority: low
parent: null
branch: board-and-shared-tooling-guards-catch-write
pullRequest: 522
createdAt: 2026-12-02T13:17:47.627Z
updatedAt: 2026-12-03T12:02:30.876Z
finishedAt: 2026-12-03T12:02:30.876Z
---

Follow-up from PR #515. board-guard.ts now reads the shell through shellWrites (hook-answer.ts), which catches mv/cp over a card and writes behind a cd, but a write wrapped in xargs, find -exec or time may get through where the old substring regex refused it. Make shellWrites see through those wrappers and add a test per command. Leftovers from the same review: shared-tooling-guard.ts:58 accepts a memory folder by its path tail only; the heredoc delimiter is read as \w+ (quoted or dashed delimiters); the R5 commit notes still describe (( n > 3 )) as a redirect.

<!-- comment 2026-12-03T11:33:19.484Z -->

Pull request #522 opened: Read writes behind time, stdbuf, xargs and find -exec in the board and shared-tooling guards https://github.com/naeemba/dashboard/pull/522

<!-- comment 2026-12-03T12:01:15.230Z -->

Review loop converged in 4 rounds (8 findings addressed, 0 rejected; commits e9ad38c3, 1a7d9b2a, 95ff2ce9). A security review afterwards found two more guard bypasses, fixed with tests in f6127b58: a cd inside 'time ( … )' moved the shell for later commands, and 'xargs sh -c kill' was no longer read as a kill. CI green on f6127b58. Converged, ready to merge.

<!-- comment 2026-12-03T12:02:30.799Z -->

Pull request #522 merged: Read writes behind time, stdbuf, xargs and find -exec in the board and shared-tooling guards https://github.com/naeemba/dashboard/pull/522
