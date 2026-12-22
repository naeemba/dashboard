---
id: e3bac1bf-83e4-42cd-91a7-69ae7086ca7c
title: "Manager preview: a failed job's row shows the end of its log"
column: Done
order: 720
priority: medium
parent: null
branch: manager-preview-a-failed-job-s-row-shows-th
pullRequest: 716
assignee: Naeem Baghi
agent: terminal 9
createdAt: 2026-12-22T11:33:35.034Z
updatedAt: 2026-12-22T13:03:28.103Z
finishedAt: 2026-12-22T13:02:50.411Z
---

Follow-up from #703 (card 823added). The preview shows only a failed job's log path because the renderer cannot read a job's log file. Add a main-process handler (an action under src/main/actions, IPC refusal as a value, errors-rule-2) that returns the last N lines of a job's log, and draw them in the preview for a failed-job need. Rule for what the preview shows in preview.ts with a test. Docs: docs/manager/README.md.

<!-- comment 2026-12-22T12:49:27.169Z -->

Pull request #716 opened: Show the end of a failed job's log in the manager's preview https://github.com/naeemba/dashboard/pull/716

<!-- comment 2026-12-22T13:02:12.678Z -->

Review loop converged, ready to merge: 1 round, 2 floor findings fixed (job-tails caches only the drawn lines, 4bc01f0df; test asserts onRead on gone and failed reads, 8313999d5). Nothing open, no conflicts, CI green on the head commit.

<!-- comment 2026-12-22T13:02:50.239Z -->

Pull request #716 merged: Show the end of a failed job's log in the manager's preview https://github.com/naeemba/dashboard/pull/716

<!-- comment 2026-12-22T13:03:27.993Z -->

Pull request #716 merged: Show the end of a failed job's log in the manager's preview https://github.com/naeemba/dashboard/pull/716
