---
id: 6790dcfd-7471-439c-8132-d955a154462c
title: "Tests: replace fixed sleeps with until() and ban them with an eslint rule"
column: Done
order: 721
priority: medium
parent: null
branch: tests-replace-fixed-sleeps-with-until-and-b
pullRequest: 717
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-22T12:32:09.727Z
updatedAt: 2026-12-22T13:09:28.896Z
finishedAt: 2026-12-22T13:08:52.796Z
---

Issue #642. 18 test files under src/ wait on 'new Promise((resolve) => setTimeout(resolve, N))' (grep -rln). Convert each to await until(() => <the condition it waits for>) from src/main/testing/until.ts, then add a no-restricted-syntax rule for *.test.ts in eslint.config banning that pattern and pointing at until. Closes #642.

<!-- comment 2026-12-22T12:49:48.742Z -->

Pull request #717 opened: Wait on what tests wait for, and refuse a fixed sleep in a test https://github.com/naeemba/dashboard/pull/717

<!-- comment 2026-12-22T12:50:27.263Z -->

Pull request #717 opened: Wait on what tests wait for, and refuse a fixed sleep in a test https://github.com/naeemba/dashboard/pull/717

<!-- comment 2026-12-22T13:07:52.260Z -->

Review loop: 1 round, 4 low/nit findings all addressed (sleep ban now covers root and scripts tests, arrow-form sleep refused, remote-host except check anchored, a rename). Main merged in (history.md auto-merged). CI passed on the head commit. Converged, ready to merge.

<!-- comment 2026-12-22T13:08:52.658Z -->

Pull request #717 merged: Wait on what tests wait for, and refuse a fixed sleep in a test https://github.com/naeemba/dashboard/pull/717

<!-- comment 2026-12-22T13:09:28.800Z -->

Pull request #717 merged: Wait on what tests wait for, and refuse a fixed sleep in a test https://github.com/naeemba/dashboard/pull/717
