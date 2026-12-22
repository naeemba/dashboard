---
id: 91cd0d4e-3ad4-4d71-b15d-d31fa98c2b63
title: recordFriction has no row in the actions inventory
column: Done
order: 690
priority: low
parent: null
branch: recordfriction-has-no-row-in-the-actions-in
pullRequest: 555
createdAt: 2026-12-04T13:38:33.413Z
updatedAt: 2026-12-06T11:38:35.330Z
finishedAt: 2026-12-06T11:38:35.330Z
---

docs/actions/inventory.md lists every entry point that changes app state and is how actions-rule-1 is audited. The friction log is written by the hook, dashboard feedback and main (src/main/friction/friction-log.ts) with no row saying why no action is needed. Cost: an audit of actions-rule-1 finds writers with no record of the decision. Add a friction section row like notes.write's (one writer each; no action needed). Issue: https://github.com/naeemba/dashboard/issues/545 Review: https://github.com/naeemba/dashboard/pull/544#discussion_r4800532476

<!-- comment 2026-12-06T11:27:21.989Z -->

Pull request #555 opened: docs(actions): inventory row for recordFriction https://github.com/naeemba/dashboard/pull/555

<!-- comment 2026-12-06T11:37:04.117Z -->

Review loop converged, ready to merge. 1 round: one nit fixed in 14661e7a (the friction rows filed dashboard feedback under CLI-over-socket, though it writes the log itself with no app). Nothing open; CI green on the head commit.

<!-- comment 2026-12-06T11:38:35.279Z -->

Pull request #555 merged: docs(actions): inventory row for recordFriction https://github.com/naeemba/dashboard/pull/555
