---
id: 3980771b-e935-4963-a170-339f49c2e0e0
title: "Welcome screen can miss a repository on Windows: large file ids are rounded"
column: Done
order: 806
priority: medium
milestone: v3
parent: null
branch: welcome-screen-can-miss-a-repository-on-win
pullRequest: 814
assignee: Naeem Baghi
agent: terminal 8
createdAt: 2026-12-26T14:27:45.989Z
updatedAt: 2026-12-26T15:38:07.877Z
finishedAt: 2026-12-26T15:38:07.259Z
---

src/main/welcome/recent-repositories.ts identityOf reads file ids from stat as plain numbers. Large Windows ids get rounded, so two folders can look like one and the welcome screen leaves one of the person's repositories out. Likely cause, not reproduced on Windows; it also fails recent-repositories.test.ts in the Windows CI job now and then (seen on #812).

Done when: identityOf compares exact ids (stat with { bigint: true }) and the test passes on Windows repeatedly.

<!-- comment 2026-12-26T15:30:03.266Z -->

Pull request #814 opened: Welcome: compare folder ids exactly, so none is missed on Windows https://github.com/naeemba/dashboard/pull/814

<!-- comment 2026-12-26T15:29:59.811Z -->

Pull request #814 opened: Welcome: compare folder ids exactly, so none is missed on Windows https://github.com/naeemba/dashboard/pull/814

<!-- comment 2026-12-26T15:36:59.393Z -->

Review loop converged, ready to merge: 1 round, no findings, no commits added. CI passed on the head commit of #814.

<!-- comment 2026-12-26T15:38:07.182Z -->

Pull request #814 merged: Welcome: compare folder ids exactly, so none is missed on Windows https://github.com/naeemba/dashboard/pull/814

<!-- comment 2026-12-26T15:38:07.427Z -->

Pull request #814 merged: Welcome: compare folder ids exactly, so none is missed on Windows https://github.com/naeemba/dashboard/pull/814
