---
id: 114e66bd-6fd8-4d4f-a7cf-6eac7eac4019
title: "v3 stage 2.3: messages and worker reports are kept in the records, so a quit loses none"
column: Done
order: 765
priority: high
milestone: v3
parent: null
branch: v3-stage-2-3-messages-and-worker-reports-ar
pullRequest: 763
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-24T23:07:31.658Z
updatedAt: 2026-12-25T02:15:59.317Z
finishedAt: 2026-12-25T02:15:59.317Z
---

Goal: a message or a worker's report is never lost, and any session can write to any other. Today a report queued behind a main's turn exists in memory only, so a quit loses it (found in stage 1.2, #759).

Read first: 'Messages between agents' in part 4 of docs/research/v3-plan-details.md, and the records docs. main is v3 now; do not touch the 2.x branch.

- A messages table in the records file: sender, receiver, text, urgency, state. Written before anything is delivered.
- Everything the app delivers to a session today goes through it: worker reports, sends between sessions and projects, started and held notices, job results. One path, no second copy. Take stock of these doors first.
- Delivered once, marked before and after. After a restart what was not delivered goes out, in order; what may have been delivered is not sent twice in silence, but marked as possibly repeated.
- Delivery stays as today for Claude sessions (into the turn or after it). The other ways in the plan come with the runner; leave the place for them, build nothing for it.
- The sender comes from the session, never from the text.
- Two sessions that keep answering each other are stopped after 10 messages with no person and no finished task between them, and the person is told.
- Old messages are cleaned up after a time you pick, with a reason.

Tests: a quit between write and delivery, a quit between delivery and mark, order, two projects, the stop after 10.

Working rules: the person is asleep, so pick where there is a sensible answer and list the picks in the pull request. Stop only if the card turns out wrong. Docs in the same pull request. Test only in a separate copy of the app with its own folders: pnpm start without --user-data-dir opens the person's real records.

<!-- comment 2026-12-25T01:41:54.682Z -->

Pull request #763 opened: Keep every message to a session in the records, so a quit loses none https://github.com/naeemba/dashboard/pull/763

<!-- comment 2026-12-25T01:45:01.804Z -->

Pull request #763 opened: Keep every message to a session in the records, so a quit loses none https://github.com/naeemba/dashboard/pull/763

<!-- comment 2026-12-25T02:14:36.314Z -->

Review of #763: converged, ready to merge. 2 rounds, 13 findings fixed, 0 rejected, nothing open, CI green on the final commit. One narrowing to know of: a notice that wakes nobody, or says the queue is held or let go, is no longer recorded when its project is already closed (501104f11). Worker reports and sends to a closed project are still kept.

<!-- comment 2026-12-25T02:15:59.238Z -->

Pull request #763 merged: Keep every message to a session in the records, so a quit loses none https://github.com/naeemba/dashboard/pull/763

<!-- comment 2026-12-25T02:15:56.333Z -->

Pull request #763 merged: Keep every message to a session in the records, so a quit loses none https://github.com/naeemba/dashboard/pull/763
