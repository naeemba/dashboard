---
id: 45dc88e2-c99e-4c0f-84aa-4dc2b1149c35
title: "Manager: a job that failed in the last hour and a pane near its memory cap are needs"
column: Doing
order: 1
priority: medium
parent: null
branch: manager-a-job-that-failed-in-the-last-hour
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-21T15:27:04.528Z
updatedAt: 2026-12-22T10:37:06.902Z
---

Card 5 of the manager redesign (research comment on card a6f82c29). Add two kinds to Needs you: a job that failed (non-zero exit, not cancelled) in the last hour, naming its command, project and pane, Enter opening its log or going to the pane that ran it; and a pane near its memory cap (the yellow nearCap state the pane rows already show), Enter going to it. Both leave once they no longer hold; both snoozable with z (#692). The rules in the needs module with tests (workflow-rule-2). Docs: docs/manager/README.md.
