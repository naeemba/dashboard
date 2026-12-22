---
id: 39cab32c-a679-4499-899f-d7ed27ee4a55
title: IPC refusals thrown instead of answered (#129)
column: Done
order: 627
priority: low
parent: null
branch: fix-github-issue-129-gh-issue-view-129-comm
pullRequest: 149
createdAt: 2026-11-01T12:06:15.202Z
updatedAt: 2026-11-01T12:24:56.906Z
finishedAt: 2026-11-01T12:24:56.906Z
---

https://github.com/naeemba/dashboard/issues/129 — projects:open refuses a remote screen's folder dialog by throwing, so the screen reads Electron's 'Error invoking remote method' wrapper. Return the refusal as a value.

<!-- comment 2026-11-01T12:24:56.906Z -->

Shipped in PR #149: the folder dialog refusal is answered as a value instead of thrown, the screen's status bar says to type the path on the host, and the notice clears after a later successful open. Version 2.32.15.
