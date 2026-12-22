---
id: 6790dcfd-7471-439c-8132-d955a154462c
title: "Tests: replace fixed sleeps with until() and ban them with an eslint rule"
column: Doing
order: 3
priority: medium
parent: null
branch: tests-replace-fixed-sleeps-with-until-and-b
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-22T12:32:09.727Z
updatedAt: 2026-12-22T12:36:29.211Z
---

Issue #642. 18 test files under src/ wait on 'new Promise((resolve) => setTimeout(resolve, N))' (grep -rln). Convert each to await until(() => <the condition it waits for>) from src/main/testing/until.ts, then add a no-restricted-syntax rule for *.test.ts in eslint.config banning that pattern and pointing at until. Closes #642.
