---
id: 1955bb34-46d6-4e72-a5a3-53d3b177dc67
title: "Flaky test: door-gh.test.ts fails now and then"
column: Done
order: 775
priority: medium
milestone: v3
parent: null
branch: flaky-test-door-gh-test-ts-fails-now-and-th
pullRequest: 776
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-25T10:37:09.514Z
updatedAt: 2026-12-25T11:50:22.929Z
finishedAt: 2026-12-25T11:50:22.929Z
---

Seen while building stage 2.9 (#774), which does not touch that code: src/main/door/door-gh.test.ts failed in one full run and passed in the next. It runs the real sandbox, so CI skips part of it. Find which case and why (a time limit under load, or a real race in the door), then fix the cause rather than raise the limit. #772 changes the same files: start after it is merged.

<!-- comment 2026-12-25T10:37:24.400Z -->

Cause, from #774: alone it fails about 1 run in 3, when the command's normal output comes before its error output; the test wants the other order. The two streams have no order between them, so check each by itself.

<!-- comment 2026-12-25T11:05:07.655Z -->

Pull request #776 opened: Sandbox tests read what a script printed in the order it was printed https://github.com/naeemba/dashboard/pull/776

<!-- comment 2026-12-25T11:50:22.532Z -->

Pull request #776 merged: Sandbox tests read what a script printed in the order it was printed https://github.com/naeemba/dashboard/pull/776
