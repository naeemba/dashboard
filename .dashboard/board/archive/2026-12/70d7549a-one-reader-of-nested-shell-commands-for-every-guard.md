---
id: 70d7549a-dcc8-4648-a44c-6cf1c892c8ea
title: One reader of nested shell commands for every guard
column: Done
order: 684
priority: low
parent: null
branch: one-reader-of-nested-shell-commands-for-eve
pullRequest: 536
createdAt: 2026-12-03T11:33:26.743Z
updatedAt: 2026-12-04T11:41:18.002Z
finishedAt: 2026-12-04T11:41:18.002Z
---

Follow-up from PR #522. The board and shared-tooling guards (shellWrites in hook-answer.ts) now see through time, stdbuf, xargs and find -exec/-execdir/-delete/-fprint, but the running-app guard and the heavy-run guard (heavy-runs.ts) keep their own xargs/find rules and do not look inside find -exec (e.g. 'find … -exec pkill …' gets past the running-app guard). Give all guards one shared reader that yields each nested command, so a wrapper learnt once covers every guard.

<!-- comment 2026-12-04T10:50:21.982Z -->

Also in scope, from PR #533's review (pre-existing, rejected there as out of scope): a quote in the middle of a word still hides the path (hook-answer.ts:221, e.g. ~/.cl'aude'/x); mv -t / --target-directory is not read (hook-answer.ts:233). Fix them in the shared reader.

<!-- comment 2026-12-04T11:02:16.439Z -->

Pull request #536 opened: One reader of nested shell commands for every guard https://github.com/naeemba/dashboard/pull/536

<!-- comment 2026-12-04T11:39:44.505Z -->

Review loop: 1 round, floor-addressed. Fixed find -execdir/-okdir folder and {} (6638f5b0), pinned commandsRun nested folder/shell in tests (3bec91e8); Windows CI then failed on those tests' POSIX paths, fixed in 82a85dd6. CI green on 82a85dd6. Still open (low): heavy-runs.ts keeps its own wrapper flag grammar (SKIPPED/XARGS), so 'stdbuf -o L pnpm test' and 'timeout -s KILL 60 pnpm test' skip the job queue, against this card's 'one reader' ask; unquoted backslash (rm ~/.cl\aude/x) passes the tooling guard; quoted verb ('"rm" ~/.claude/x') tracked in #537. Ready for the user to merge, or for a follow-up on heavy-runs first.

<!-- comment 2026-12-04T11:41:17.971Z -->

Pull request #536 merged: One reader of nested shell commands for every guard https://github.com/naeemba/dashboard/pull/536
