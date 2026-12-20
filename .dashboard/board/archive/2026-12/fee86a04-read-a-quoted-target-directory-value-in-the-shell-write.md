---
id: fee86a04-7ee7-484f-8877-88b76e1f8581
title: Read a quoted --target-directory="…" value in the shell write reader
column: Done
order: 452
priority: medium
parent: null
branch: read-a-quoted-target-directory-value-in-the
pullRequest: 533
createdAt: 2026-12-03T11:50:21.061Z
updatedAt: 2026-12-04T10:51:17.175Z
finishedAt: 2026-12-04T10:51:17.175Z
---

copiedInto in src/main/workflow/hook-answer.ts keeps the opening quote of a joined --target-directory="…" value: cp a --target-directory="$HOME/.claude" resolves to <cwd>/"$HOME/.claude, so both the shared-tooling guard and the board guard let the copy through. Fix in one place copiedInto and timeReport both use: take a leading quote off a joined flag value, with a test case. Issue: https://github.com/naeemba/dashboard/issues/524 Review: https://github.com/naeemba/dashboard/pull/522#discussion_r4784166517

<!-- comment 2026-12-04T10:38:17.912Z -->

Pull request #533 opened: Shell guards: read a quoted --target-directory="…" folder https://github.com/naeemba/dashboard/pull/533

<!-- comment 2026-12-04T10:49:54.970Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed one finding (0e78633d); two out-of-scope findings rejected as pre-existing, tracked in the follow-up issue: a mid-word quote hiding the path (hook-answer.ts:221) and mv -t/--target-directory not read (hook-answer.ts:233). CI green on the head commit.

<!-- comment 2026-12-04T10:51:17.139Z -->

Pull request #533 merged: Shell guards: read a quoted --target-directory="…" folder https://github.com/naeemba/dashboard/pull/533
