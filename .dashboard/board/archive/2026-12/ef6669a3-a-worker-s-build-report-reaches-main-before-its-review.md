---
id: ef6669a3-7bda-4a58-9bc0-90c9199c8e7b
title: A worker's build report reaches main before its review starts in the pane
column: Done
order: 16.83084577114428
priority: high
parent: null
branch: a-worker-s-build-report-reaches-main-before
pullRequest: 600
createdAt: 2026-12-07T13:42:30.331Z
updatedAt: 2026-12-08T11:11:11.443Z
finishedAt: 2026-12-08T11:11:11.443Z
---

When the review started 8, 11 and 14 seconds after the worker's last message, main never got the "finished its turn" notice: 3 of 5 ledger-cli-ui dispatches on 2026-12-07. `pane report 3:4` answered "It has not ended a turn since it was started." For #174 the worker's four caveats (not clicked through in a browser, one timeout under load, two behaviour gaps) never reached main or the person. Reports arrived when the gap was 20 s or more.

Wanted: the worker's last message is delivered to main before the review session starts in that pane, whatever the gap; pane report keeps the previous session's report until the new one ends a turn. A test on the ordering decision.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-08T10:56:10.170Z -->

Pull request #600 opened: A worker's report reaches main when its review starts in the pane seconds after it https://github.com/naeemba/dashboard/pull/600

<!-- comment 2026-12-08T11:10:30.510Z -->

Review loop converged in 1 round, ready to merge. Two low findings were fixed: a finished stop's notice now goes to the main captured when the stop is heard, not to the page's main once the dispatcher has been cleared (727b84fe), and a test now covers the pause branch's mainsWorker check (8c0cd055). Nothing is left open. CI passed on the head commit.

<!-- comment 2026-12-08T11:11:11.396Z -->

Pull request #600 merged: A worker's report reaches main when its review starts in the pane seconds after it https://github.com/naeemba/dashboard/pull/600
