---
id: b03ceabb-f852-4662-88fd-a13150c0b629
title: Explorer lists folders before files in each folder
column: Done
order: 578
priority: medium
parent: null
branch: explorer-lists-folders-before-files-in-each
pullRequest: 678
createdAt: 2026-12-20T16:03:09.342Z
updatedAt: 2026-12-20T20:41:44.548Z
finishedAt: 2026-12-20T20:41:44.548Z
---

Today the Explorer sorts a folder's rows by name with folders and files mixed (fileOrder in src/main/app/git.ts also puts README first). Want VS Code's order: in each folder, its folders first, then its files, each group by name, case-insensitive and numbers in natural order (file2 before file10). Keep README first among the files if the drawer docs still want that (fileOrder's comment says why). One small decision module with a test (workflow-rule-2); quick open and the @ list keep their own ranking.

<!-- comment 2026-12-20T20:31:44.381Z -->

Pull request #678 opened: List each Explorer folder's folders before its files, in natural order https://github.com/naeemba/dashboard/pull/678

<!-- comment 2026-12-20T20:40:57.461Z -->

Review loop: 1 round, one nit fixed in e36ff8bf7 (cut comments describing another file's ordering). Nothing open, no conflicts, CI green on the head commit. Converged, ready to merge.

<!-- comment 2026-12-20T20:41:44.441Z -->

Pull request #678 merged: List each Explorer folder's folders before its files, in natural order https://github.com/naeemba/dashboard/pull/678
