---
id: 43ceddd8-1f20-4512-9578-37eaaaa6952a
title: Make the POSIX path-literal tests portable instead of skipping them on Windows
column: Done
order: 326
priority: low
parent: null
branch: make-the-posix-path-literal-tests-portable
pullRequest: 398
updatedAt: 2026-11-26T12:21:28.325Z
finishedAt: 2026-11-26T12:21:28.325Z
---

PR #197 skips 26 tests on Windows with `posixPathsOnly` because their expected values are POSIX literals such as /work/app. Every function behind them goes through node:path (exportTarget, docScope, fileCandidates, worktreePathFor, projectOfFolder, pickedFolder, projectNamed, firstProjectsFile, the project CLI and requests), so building fixtures with path.resolve("/work/app") and expecting path.join(base, "notes", "a.txt") keeps them on both platforms. Skipped, the Windows job never runs the branches only Windows reaches: for example exportTarget's startsWith(`..${path.sep}`) check takes a backslash there, and nothing checks that a name like notes\a.txt stays inside the folder.

Files: src/main/app/projects.test.ts, src/main/chat/chat-export-target.test.ts, src/main/drawer/docs-list.test.ts, src/main/nvim/file-open.test.ts, src/main/projects/project-cli.test.ts, src/main/projects/project-named.test.ts, src/main/projects/project-requests.test.ts, src/main/projects/projects-first.test.ts, src/main/ship/ship.test.ts, src/main/workers/session-requests.test.ts.

Done when `grep -rn posixPathsOnly src/` prints nothing.

Review: https://github.com/naeemba/dashboard/pull/197#discussion_r4441552042

<!-- comment 2026-11-17T10:41:37.458Z -->

Also covers the 5 pane run --in tests from #316, now skipped on win32 (posixPathsOnly).

<!-- comment 2026-11-17T13:46:32.965Z -->

Add the 4 dropsFirstConnection tests from #322 (board sync retry on a dropped connection): skipped on win32 because the fake is a POSIX shell script git on Windows cannot run.

<!-- comment 2026-11-26T10:43:06.590Z -->

Rescope from main, 2026-11-26 check: now 45 posixPathsOnly( calls in 14 files (the card lists 26 in 10); new ones in browser-cli, projects-write, projects-file, session-requests-run-in tests. The dropsFirstConnection tests are done by #388 (posixCommandsOnly), leave them out. Large: if it does not split cleanly, do the files with the most calls first and say what is left.

<!-- comment 2026-11-26T11:35:21.088Z -->

Overlap check before starting: PR #393 (Worktree sweeps treat board-only leftovers as nothing to keep) also edits src/main/ship/ship.test.ts: it changes the ship import on line 3 and appends a removalChanges describe at the end. This card changes lines 6 (the posixPathsOnly import), 55 and 60 of that file. Different hunks, but the line 3 and line 6 edits are close enough that git may report a conflict in the imports. No other in-flight card or PR touches the 14 test files.

<!-- comment 2026-11-26T11:54:24.278Z -->

Pull request #398 opened: Make the POSIX path-literal tests portable instead of skipping them on Windows https://github.com/naeemba/dashboard/pull/398

<!-- comment 2026-11-26T12:16:34.917Z -->

Review loop: converged, ready to merge. 2 rounds, floor-addressed, nothing open; CI passed on f752dae6; no conflict with main. grep posixPathsOnly src/ prints nothing. Scope note: round 1 (4fd66050) went past tests-only and changed src/main/projects/projects-first.ts writtenPath to write ~/a/b with / on every platform, since on Windows it wrote ~\a\b, which wholePath never reads back. That is a real Windows bug the ported tests exposed. Round 2 (f752dae6) only fixed a comment.

<!-- comment 2026-11-26T12:21:28.300Z -->

Pull request #398 merged: Make the POSIX path-literal tests portable instead of skipping them on Windows https://github.com/naeemba/dashboard/pull/398
