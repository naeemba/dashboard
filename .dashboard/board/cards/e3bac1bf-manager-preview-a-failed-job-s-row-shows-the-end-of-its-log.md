---
id: e3bac1bf-83e4-42cd-91a7-69ae7086ca7c
title: "Manager preview: a failed job's row shows the end of its log"
column: Doing
order: 6
priority: medium
parent: null
branch: manager-preview-a-failed-job-s-row-shows-th
assignee: Naeem Baghi
agent: terminal 9
createdAt: 2026-12-22T11:33:35.034Z
updatedAt: 2026-12-22T12:43:25.659Z
---

Follow-up from #703 (card 823added). The preview shows only a failed job's log path because the renderer cannot read a job's log file. Add a main-process handler (an action under src/main/actions, IPC refusal as a value, errors-rule-2) that returns the last N lines of a job's log, and draw them in the preview for a failed-job need. Rule for what the preview shows in preview.ts with a test. Docs: docs/manager/README.md.
