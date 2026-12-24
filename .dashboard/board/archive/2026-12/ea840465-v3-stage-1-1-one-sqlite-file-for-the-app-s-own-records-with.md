---
id: ea840465-b181-48a6-8de7-b5b0a4d5ba37
title: "v3 stage 1.1: one SQLite file for the app's own records, with layout steps and backups"
column: Done
order: 757
priority: high
milestone: v3
parent: null
branch: v3-stage-1-1-one-sqlite-file-for-the-app-s
pullRequest: 751
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-24T21:55:33.109Z
updatedAt: 2026-12-24T22:44:08.111Z
finishedAt: 2026-12-24T22:42:49.426Z
---

Goal: one SQLite file for the app's own records, ready for the state that card 2 of stage 1 moves in. Nothing visible changes.

- Node's built-in sqlite module, no new dependency. Check first that the Electron this app ships has it, and in which form (flag, warning, version); say so in the docs. If it does not, stop and report.
- Location: the plan says ~/.dashboard, one file per computer. A second copy of the app with its own userData (development, tests, screenshots) must get its own file, never the person's. Look at how pane-ports.json and app-address.ts tell copies apart.
- Layout versions: numbered steps, run in one transaction at start. The file is copied before a layout change, with a small number of copies kept. A file from a newer app is refused with a plain message and left untouched.
- A damaged file is put aside, never deleted; the app starts with a new one and tells the person.
- Only the app opens it. The short-lived commands go through the app as today.
- An events table that is only added to (what happened, when, to which card), as part 3 of the details names it. Create only tables this card uses; the other card adds its own.
- Modules import nothing from Electron: paths come in as arguments.

Tests: a new file, a layout step, a failed step that leaves the old file whole, a newer file, a damaged file, two copies of the app.

Read first: docs/research/v3-plan.md, then parts 2, 3, 6 and 10 of docs/research/v3-plan-details.md. main is v3 now; do not touch the 2.x branch.

Working rules: the person is asleep, so do not stop for a question that has a sensible answer: pick, and list the pick in the pull request. Stop only if the card turns out wrong. Keep the change to this card; a second problem becomes a line in your report. Update the feature docs in the same pull request. Never test against the real userData or the real ~/.dashboard: use a copy of the app with its own folders.

<!-- comment 2026-12-24T22:11:47.203Z -->

Pull request #751 opened: Keep the app's own records in one SQLite file https://github.com/naeemba/dashboard/pull/751

<!-- comment 2026-12-24T22:41:20.084Z -->

Converged, ready to merge. The review loop on #751 ran 2 rounds (floor-addressed): 9 findings fixed, 1 rejected as out of scope (main.ts:135, tracked in #757). Nothing is open and CI passed on cd915e14b. One recorded value changed: card.moved events now say by: app or outside, where they said app or command, because a pull or a hand edit was being recorded as the command's move.

<!-- comment 2026-12-24T22:42:49.252Z -->

Pull request #751 merged: Keep the app's own records in one SQLite file https://github.com/naeemba/dashboard/pull/751

<!-- comment 2026-12-24T22:44:08.041Z -->

Pull request #751 merged: Keep the app's own records in one SQLite file https://github.com/naeemba/dashboard/pull/751
