---
id: 3980771b-e935-4963-a170-339f49c2e0e0
title: "Welcome screen can miss a repository on Windows: large file ids are rounded"
column: Doing
order: 2
priority: medium
milestone: v3
parent: null
branch: welcome-screen-can-miss-a-repository-on-win
assignee: Naeem Baghi
agent: terminal 8
createdAt: 2026-12-26T14:27:45.989Z
updatedAt: 2026-12-26T15:22:57.245Z
---

src/main/welcome/recent-repositories.ts identityOf reads file ids from stat as plain numbers. Large Windows ids get rounded, so two folders can look like one and the welcome screen leaves one of the person's repositories out. Likely cause, not reproduced on Windows; it also fails recent-repositories.test.ts in the Windows CI job now and then (seen on #812).

Done when: identityOf compares exact ids (stat with { bigint: true }) and the test passes on Windows repeatedly.
