---
id: 49190535-e348-4ee5-9283-f401241fdbb6
title: "The review prompt can say what each round fixed: it reads the commits the loop names"
column: Done
order: 513
priority: medium
parent: null
branch: the-review-prompt-can-say-what-each-round-f
pullRequest: 609
createdAt: 2026-12-07T13:43:12.314Z
updatedAt: 2026-12-08T15:02:49.276Z
finishedAt: 2026-12-08T15:02:49.276Z
---

The app's review prompt says to judge rounds "from the result the loop returns alone: do not open its task output files" and to report "what each one fixed" and "whether any round changed what the card asked for". The result's history holds only counts. 4 of 12 ledger review reports said so ("the loop's result gives only counts… I cannot say what each one fixed"), and main read commits by hand 3 times. On #179 three scope additions surfaced only because main read the commits, 33 minutes in.

Wanted: the prompt tells the session to run `git show --stat` (or `git log --format`) on each sha the result names and say what changed, which is not the task output it is told to leave alone. The pr-loop repository has been asked to return one line per finding; when its result carries them, use those. src/main/ship/review-loop-install.ts and the review prompt are the app's side.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-07T14:03:04.294Z -->

The pr-loop repository merged its side (its PR #9, installed): each fix round in the loop's result now carries `findings`, one line per thread: path, severity, title, and "addressed in <sha>" or "rejected: <reason>". Use those lines for what each round fixed; fall back to git show --stat on the shas only for a result without them.

<!-- comment 2026-12-08T14:56:49.428Z -->

Pull request #609 opened: Review prompt says where each round's fixes are read https://github.com/naeemba/dashboard/pull/609

<!-- comment 2026-12-08T15:01:43.490Z -->

Review loop on #609: converged, ready to merge. 1 review round, 0 findings, no fix commits, no conflicts with main; CI passed on the head commit.

<!-- comment 2026-12-08T15:02:49.240Z -->

Pull request #609 merged: Review prompt says where each round's fixes are read https://github.com/naeemba/dashboard/pull/609
