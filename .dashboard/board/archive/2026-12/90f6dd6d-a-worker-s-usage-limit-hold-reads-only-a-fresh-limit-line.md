---
id: 90f6dd6d-4935-4830-99f0-dd7575ad07b6
title: A worker's usage-limit hold reads only a fresh limit line and never outlasts 7 days
column: Done
order: 16.90547263681592
priority: high
parent: null
branch: a-worker-s-usage-limit-hold-reads-only-a-fr
pullRequest: 645
createdAt: 2026-12-16T16:20:29.544Z
updatedAt: 2026-12-16T16:58:54.445Z
finishedAt: 2026-12-16T16:58:54.445Z
---

#643 (beny1993) merged with all 16 threads of our review still open: https://github.com/naeemba/dashboard/pull/643#pullrequestreview-6368083629

Fix every finding from that review in a new PR off main, replying on each #643 thread with the fixing commit (or why it is rejected):
- medium: the transcript fallback can pick up an old limit line, so the queue stays held for a day (a year for a weekly line) until the app restarts. Read only a fresh `rate_limit` entry, take the reset from its own `resetsAt`, cap the hold at 7 days.
- lows: wake re-fires every minute on a fast clock; `continue` typed into a busy worker; bar limit text missing/stale (main's own pane, after reload, after a later reset, in Alt+W); a limit hit while answering the app's own question is lost; a model-specific limit holds every worker; `transcriptTail` duplicates `logEnd`; reset time printed two ways; the queue-hold notice wakes main onto the same limit and blames the usage cap (contradicts workers-decision-25); untested new branches and a test green before the change.
- nits: as posted on the review.

<!-- comment 2026-12-16T16:37:54.400Z -->

Pull request #645 opened: A worker's usage-limit hold reads only a fresh limit line and never outlasts 7 days https://github.com/naeemba/dashboard/pull/645

<!-- comment 2026-12-16T16:57:28.775Z -->

Review loop converged, ready to merge. 2 rounds, 6 findings fixed (1 medium, 2 low, 3 nits), 0 rejected, nothing left open. Commits ba99d89a, 1396cf04, 051f8cc3, 9e793f9b. CI green on the head commit.

<!-- comment 2026-12-16T16:58:54.363Z -->

Pull request #645 merged: A worker's usage-limit hold reads only a fresh limit line and never outlasts 7 days https://github.com/naeemba/dashboard/pull/645
