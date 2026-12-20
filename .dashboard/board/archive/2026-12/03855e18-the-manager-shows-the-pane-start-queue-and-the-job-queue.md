---
id: 03855e18-df6f-4920-9210-3ea2e55dd6d1
title: The manager shows the pane start queue and the job queue across every project
column: Done
order: 432
priority: medium
parent: null
branch: the-manager-shows-the-pane-start-queue-and
pullRequest: 513
createdAt: 2026-12-01T12:42:09.980Z
updatedAt: 2026-12-01T13:33:44.569Z
finishedAt: 2026-12-01T13:33:44.569Z
---

User ask 2026-12-01: see both queues in the app. Today the pane start queue shows only per project in a Claude screen's workers popup (chat-workers-view.ts, worker-roster.ts), and the job queue (src/main/actions/job/job-queue.ts) shows nowhere but 'job list'.

Build: a new manager screen beside manager, command and log (MANAGER_MODES in src/shared/keys/modes.ts; follow keys-rule-1 and keys-rule-2: ACTIONS row, page wiring, help.ts blurb within BLURB_WORD_LIMIT, feature README).
- Pane starts: every queued start across projects, in order: project, card or prompt head, position, and why it waits (cap, --after card, budget hold; the same reason text 'pane queue' prints, from the one place that decides it, errors-rule-1). The 'held:' line when one holds every entry.
- Jobs: running, then queued, then the last few finished: command, folder, asking pane, waited/ran for, exit code. Same data 'job list' reads.
- Keyboard first (conventions-rule-1): arrows walk rows, a click selects then acts like Enter; Enter on a job opens its log; the withdraw key unqueues a start or cancels a queued/running job, through the existing actions (actions-rule-1), never a second copy.
- Live: redraw on the events that already move the queue and the jobs (the queue's change event the workers popup listens to; add one for jobs if none exists), no polling.
- Row text and ordering decisions in a small module with a test (workflow-rule-2); the view is wiring.
Hand check in the app, since there is no DOM test environment.

<!-- comment 2026-12-01T12:57:07.358Z -->

PR #513: queues section on the manager (pane starts with held line, jobs running/queued/last 5 done), Enter opens a job's log, D unqueues or cancels through pane.unqueue and job.cancel (job.cancel now takes a user cancel from the screen). Not hand-checked in the app: needs a rebuild.

<!-- comment 2026-12-01T12:57:19.337Z -->

Pull request #513 opened: The manager shows the pane start queue and the job queue across every project https://github.com/naeemba/dashboard/pull/513

<!-- comment 2026-12-01T13:31:49.170Z -->

Review loop: floor-addressed after 2 rounds, CI green on the head commit. Converged above the floor; it can be merged. Left open (low/nit): a listedJobs place/waits test in job-queue.test.ts; a test for drain's waits-key branch; job-runner.ts:63 can keep a cut line starting with U+FFFD, and its BYTES_PER_LINE comment says 64 KB where 30 x 2 KB is 60 KB. Still needs a hand check in a rebuilt app.

<!-- comment 2026-12-01T13:32:35.007Z -->

Correction: the three lows I listed as open were already fixed by round 2's commits: 765d64e1 (place/waits test), 177c9384 (waits-key test) and 66a4a7e8 (U+FFFD strip, 60 KB comment). No new commit. The head is still 66a4a7e8 and CI passed on it. The place test fails when ordinal(at + 1) is changed to ordinal(at). Converged, ready to merge.

<!-- comment 2026-12-01T13:33:44.540Z -->

Pull request #513 merged: The manager shows the pane start queue and the job queue across every project https://github.com/naeemba/dashboard/pull/513
