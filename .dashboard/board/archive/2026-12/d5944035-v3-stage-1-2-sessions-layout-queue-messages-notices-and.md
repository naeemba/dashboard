---
id: d5944035-bb5a-495f-850d-7ea9a8f0a65d
title: "v3 stage 1.2: sessions, layout, queue, messages, notices and usage move into SQLite, imported once"
column: Done
order: 759
priority: high
milestone: v3
parent: null
branch: v3-stage-1-2-sessions-layout-queue-messages
pullRequest: 759
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-24T21:55:41.129Z
updatedAt: 2026-12-25T01:24:45.182Z
finishedAt: 2026-12-25T00:15:53.480Z
---

Goal: the app's own state lives in the SQLite file from card 1, so a restart brings everything back. It is a real migration of the person's daily state: losing a layout or the queue on the first start is the main risk.

Start with an inventory of every file the app writes for itself in userData, ~/.dashboard and ~/.config/dashboard, and what each is for. Put the table in the docs. Then move: open sessions and pages with their layout, the queue, messages and reports, held notices and snoozes, usage readings and counts, the session index. Decide the rest file by file and say why.

Stay files: cards, workflows, projects.yaml, settings.json, notes, manager pages. Also stay files: anything a short-lived command or another copy of the app reads while the app is closed, such as the socket pointer and pane-ports.json, unless you give them a way that works.

- Import once, in one transaction, on the first start. The old files are read and left in place, unchanged, so a 2.x app still opens with its state from that day. A second start does not import again.
- An old file that is missing or damaged costs only its own part, with a notice, never the start of the app.
- Write as often as the files were written; a crash loses no more than today.
- Every reader of a moved file is found and moved (known-folders.ts reads the session file from the command, for one). No second copy that can disagree.
- Work in steps with a commit per kind of state. If the whole is too big to review as one pull request, do sessions, layout and queue here, and report the rest as a follow-up.

Tests: import from real-shaped 2.86 files, a second start, a missing and a damaged file, a crash between write and close. Then try a restart by hand in a separate copy of the app with its own folders.

Read first: docs/research/v3-plan.md, then parts 2, 3, 6 and 10 of docs/research/v3-plan-details.md. main is v3 now; do not touch the 2.x branch.

Working rules: the person is asleep, so do not stop for a question that has a sensible answer: pick, and list the pick in the pull request. Stop only if the card turns out wrong. Keep the change to this card; a second problem becomes a line in your report. Update the feature docs in the same pull request. Never test against the real userData or the real ~/.dashboard: use a copy of the app with its own folders.

<!-- comment 2026-12-24T22:12:28.364Z -->

From stage 1.1 (#751): `pnpm start` without `--user-data-dir` opens the person's real records. A layout step run that way makes the installed app refuse the file, so run this branch only on a copy with its own folders. Records that cannot be opened stop the launch with a box; that pick stands, so an import that fails must not leave the file in that state.

<!-- comment 2026-12-24T23:07:49.209Z -->

Pull request #759 opened: Keep the app's state in its records file, read in once from 2.x's files https://github.com/naeemba/dashboard/pull/759

<!-- comment 2026-12-24T23:17:20.130Z -->

Pull request #759 opened: Keep the app's state in its records file, read in once from 2.x's files https://github.com/naeemba/dashboard/pull/759

<!-- comment 2026-12-24T23:53:58.454Z -->

Review loop on #759: converged, ready to merge. 2 rounds, 10 findings fixed, 0 rejected, nothing open. Main then conflicted in 3 files and was merged in (4956e3aa5). That merge also moved the records setup out of main.ts into src/main/records/app-records.ts, since main.ts had passed 600 lines, and reads the new skills-written.json through record-file.ts. No review round read this merge, and the app was not started on it. pnpm check and CI pass on 4956e3aa5.

<!-- comment 2026-12-25T00:14:55.361Z -->

Restart check done on #759 after the merge with main, in a separate copy with its own HOME, on files a real 2.86.0 run wrote: first start, SIGKILL, normal quit, and a damaged session.json or pane-queue.json all pass. One bug found and fixed (5c48aac98): the line for a newer release covered the damaged-file message after about a second. A review of the merge commit found no defects. CI passes on 5aa527dc5; ready to merge.

<!-- comment 2026-12-25T00:15:53.254Z -->

Pull request #759 merged: Keep the app's state in its records file, read in once from 2.x's files https://github.com/naeemba/dashboard/pull/759

<!-- comment 2026-12-25T01:24:44.785Z -->

Pull request #759 merged: Keep the app's state in its records file, read in once from 2.x's files https://github.com/naeemba/dashboard/pull/759
