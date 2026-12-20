---
id: b03ceabb-f852-4662-88fd-a13150c0b629
title: Explorer lists folders before files in each folder
column: Doing
order: 0
priority: medium
parent: null
branch: explorer-lists-folders-before-files-in-each
createdAt: 2026-12-20T16:03:09.342Z
updatedAt: 2026-12-20T20:28:18.324Z
---

Today the Explorer sorts a folder's rows by name with folders and files mixed (fileOrder in src/main/app/git.ts also puts README first). Want VS Code's order: in each folder, its folders first, then its files, each group by name, case-insensitive and numbers in natural order (file2 before file10). Keep README first among the files if the drawer docs still want that (fileOrder's comment says why). One small decision module with a test (workflow-rule-2); quick open and the @ list keep their own ranking.
