---
id: e8d72ae4-20f2-4cc4-96e5-50742f696efd
title: Summary view shows a live line while an agent waits on a job, background task or subagent
column: Done
order: 732
priority: high
parent: null
branch: summary-view-shows-a-live-line-while-an-age
pullRequest: 727
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-22T23:13:05.103Z
updatedAt: 2026-12-23T00:23:47.545Z
finishedAt: 2026-12-23T00:23:47.545Z
---

User, 2026-12-23, with a screenshot of a worker's Claude screen in the summary view: the turn ended with "Job j3379 is now running... I'll pick up again when it finishes", and the screen shows only static text, so "it seems to the eye that there is nothing it is doing, but when you open it, actually you see there is a task running there". The summary view (#707/#718/#723) hides the live state the full transcript and task strip show.

Want:
1. While anything of the agent's is still going (a turn in progress, a registered job it waits on, a background shell or Monitor, a subagent or workflow), the summary view shows one live line at its end: what it is (`job j3379: release suite`), how long it has run, ticking, and a moving mark, so a glance tells working from idle.
2. A turn in progress shows its row as working with the time ticking, not as a finished "worked 31s".
3. The line goes the moment the thing ends; Enter or a click on it opens what the full view shows for it (the task strip row, the job's log).
4. The decision of what counts as still going and which line to show lives in a module with a test (workflow-rule-2), reading the same state the task strip and `pane list` read, never a second copy.
5. Hidden screens still defer their paint (#725): the ticking must not repaint a screen that is not in view.
Docs: the chat feature README's summary-view section; screenshots via scripts/performance/screenshot.mjs.

<!-- comment 2026-12-23T00:01:46.554Z -->

Pull request #727 opened: Summary view ends on a live line while a job, task or turn goes on https://github.com/naeemba/dashboard/pull/727

<!-- comment 2026-12-23T00:22:25.765Z -->

Review loop converged, ready to merge: 2 rounds, 5 findings addressed (job-id cache, live-line turn hidden while a question waits, repaint after a queue read, test order, a false comment), none rejected; CI green on head 799283ae0.

<!-- comment 2026-12-23T00:23:47.267Z -->

Pull request #727 merged: Summary view ends on a live line while a job, task or turn goes on https://github.com/naeemba/dashboard/pull/727
