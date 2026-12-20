---
id: 8e00d1f8-0486-4381-a5c3-575d854fbc66
title: One cd-following helper for the three Bash guards, ending a cd at a subshell's close
column: Done
order: 290
priority: low
parent: null
branch: one-cd-following-helper-for-the-three-bash
pullRequest: 359
createdAt: 2026-11-24T11:04:19.314Z
updatedAt: 2026-11-24T12:24:38.754Z
finishedAt: 2026-11-24T12:24:38.754Z
---

Follow-up from #349. package-manager-guard.ts, test-run-guard.ts and the worktree guard each walk a command's cd; only the worktree guard ends a cd when a ( … ) subshell closes. So '(cd storefront && pnpm i) && npm install' in new-crm is judged in storefront and the root npm install is refused. Move the walk to one helper in hook-answer.ts that all three call, with that case as its test.

<!-- comment 2026-11-24T11:23:10.725Z -->

Also from #349's loop: worktree-guard reads 'cd -P <dir>' as cd into '-P'; the shared walk should skip cd's flags. 5ed72c31 on #349's branch (reverted only for a 152-wide comment) already had a correct shared walk to start from.

<!-- comment 2026-11-24T11:30:23.032Z -->

Also: an msys-style 'cd /c/work' resolves to C:\c\work on Windows, so the guard finds no lockfile and fails open.

<!-- comment 2026-11-24T12:10:35.964Z -->

Pull request #359 opened: One cd walk for the three Bash guards, and Git Bash drive paths on Windows https://github.com/naeemba/dashboard/pull/359

<!-- comment 2026-11-24T12:23:28.642Z -->

PR #359 review loop converged in 2 rounds, ready to merge. Round 1 found 1 issue: the worktree guard test fixtures used a path Git Bash reads as a drive. Fixed in fdb41909 by rooting them at /project. Round 2's re-review was clean. No conflict with main. CI passed 5/5 on head fdb41909. Nothing left open.

<!-- comment 2026-11-24T12:24:38.724Z -->

Pull request #359 merged: One cd walk for the three Bash guards, and Git Bash drive paths on Windows https://github.com/naeemba/dashboard/pull/359
