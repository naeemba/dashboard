---
id: 0aa01c10-b180-4743-8711-806fa633cf27
title: "A worker report keeps its head: the done notice and pane report stop cutting the outcome off"
column: Done
order: 16.81094527363184
priority: high
parent: null
branch: a-worker-report-keeps-its-head-the-done-not
pullRequest: 592
createdAt: 2026-12-07T13:42:23.581Z
updatedAt: 2026-12-07T15:04:42.122Z
finishedAt: 2026-12-07T15:04:42.122Z
---

The "has finished its turn" notice keeps only the last 4,000 characters (LAST_MESSAGE_KEPT in src/shared/workers/done-report.ts, "the end of a message is where a worker says what it did"). Workers open with the outcome and the pull request link, so that is what is lost: 7 of 20 reports cut (pragma 4 of 15, tech-news 3 of 5, one 8,813 characters with more than half gone). Main's next call each time re-found the head (`gh pr list`, `glab api …/notes`), and one summary went to the person without the worker's verdict. pane report has the same cut, and is gone once the pane is released.

Wanted: when cutting, keep head and tail with a "… N characters cut …" mark between; the notice names where the whole report is; pane report answers the whole message and still answers after a release (for a while, or from the session log). Test the cut.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-07T14:47:41.456Z -->

Pull request #592 opened: A worker's report keeps its head: notices and pane views cut in the middle, pane report prints it whole https://github.com/naeemba/dashboard/pull/592

<!-- comment 2026-12-07T15:03:22.389Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed 3 findings in f84ce257: a report over 50,000 characters was cut twice (now once), stale tail/whole wording in comments and docs, and a new test that pane report keeps a long report whole. Round 2 re-review resolved all three. Nothing left open; CI green on the head commit.

<!-- comment 2026-12-07T15:04:42.041Z -->

Pull request #592 merged: A worker's report keeps its head: notices and pane views cut in the middle, pane report prints it whole https://github.com/naeemba/dashboard/pull/592
