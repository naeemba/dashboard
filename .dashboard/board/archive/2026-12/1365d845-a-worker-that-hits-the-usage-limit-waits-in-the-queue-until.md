---
id: 1365d845-ea78-44b9-b06a-2083266ee1c9
title: A worker that hits the usage limit waits in the queue until it resets
column: Done
order: 16.90049751243781
priority: high
parent: null
branch: a-worker-that-hits-the-usage-limit-waits-in
pullRequest: 643
createdAt: 2026-12-15T22:03:45.619Z
updatedAt: 2026-12-16T10:51:49.455Z
finishedAt: 2026-12-16T10:51:49.455Z
---

Benyamin asked for idea 5 from the T3 Code comparison (card 2150ad2b): treat a Claude usage limit as its own state.

What happened: on 2026-12-15 several review loops and workers hit the 5-hour usage limit ('limit resets 4:40pm'). Each agent and its retries failed, stopped mid-round (one left 22 files half-edited), and main had to notice and restart them by hand.

- Recognise a usage-limit stop: in a worker's output or session (the 'usage limit' / 'resets <time>' message), and in Claude screen and SDK errors. Parse the reset time, with its timezone.
- Show it as its own state: pane list/status and the pane's bar say 'usage limit until 16:40' rather than done or failed, and main is told once, not with a report.
- Hold the queue: no new worker starts until the reset, and the pane queue line names it as the reason (like the weekly budget hold).
- At the reset, wake the stopped worker by sending it 'continue', so it carries on where it stopped; a review loop is resumed, not restarted.
- Decisions (parsing, the state, hold or wake) go in small modules with tests (workflow-rule-2); docs in docs/usage and docs/workers in the same PR.
- Out of scope: a second account through CLAUDE_CONFIG_DIR.
- Push to the fork remote and open the PR with gh pr create -R naeemba/dashboard. No /pr-loop afterwards: main starts the review.

<!-- comment 2026-12-15T22:21:31.805Z -->

Pull request #643 opened: A worker that hits the usage limit waits in the queue until it resets https://github.com/naeemba/dashboard/pull/643

<!-- comment 2026-12-16T10:51:49.414Z -->

Pull request #643 merged: A worker that hits the usage limit waits in the queue until it resets https://github.com/naeemba/dashboard/pull/643
