---
id: 95a37cca-5ad7-47dc-81ce-3c0832fbfa95
title: "A job shows in the Claude screen as a status card: waiting, running, passed or failed, its output a click away"
column: Done
order: 433
priority: medium
parent: null
branch: a-job-shows-in-the-claude-screen-as-a-statu
pullRequest: 514
createdAt: 2026-12-01T13:06:56.772Z
updatedAt: 2026-12-01T14:12:45.144Z
finishedAt: 2026-12-01T14:12:45.144Z
---

User ask 2026-12-01 (screenshot): a job's result lands in a Claude screen as a plain user message ('job j157 `pnpm test` in <folder>: exit 1 after 58s. Last 30 lines: ...'), hard to read. Want: a card per job in the conversation with an icon for its state: waiting (queued), a spinner while running, a tick when it passed, a cross when it failed; the command, folder (short) and duration on one line; the log's last lines hidden until opened.
- The card appears when the job is registered (the agent's job run call / the job_run tool) and moves through its states live, from the jobs:read/jobs:change channels #513 (card 03855e18) adds; it is the same card when the result message arrives, which renders as that card rather than as raw text. The agent still receives the full text: only the screen's rendering changes.
- Keyboard first (conventions-rule-1, keys-rule-2): the card opens with the key that unfolds a tool call, and a click selects it then does what Enter does; Enter on an open card can open the full log, as the queues screen's Enter does.
- Which message is a job's result, and the state a card shows, decided in a small module with a test (workflow-rule-2), matched on the one place that writes the result text (errors-rule-1: no second copy of its format).
- Terminal Claude panes keep the plain text.
- Help blurb for the Claude screen updated within BLURB_WORD_LIMIT; chat feature docs updated.
Hand check in the app after release.

<!-- comment 2026-12-01T13:47:18.227Z -->

Pull request #514 opened: Draw a job on the Claude screen as a live status card https://github.com/naeemba/dashboard/pull/514

<!-- comment 2026-12-01T14:11:39.004Z -->

Review loop: converged, ready to merge. 2 rounds (floor-addressed at low): round 1 fixed 6 findings in 5 commits, round 2 fixed 3 low/nit threads in 3 commits (queue-strip docs clause, a shadowed loop variable in chat-job-view.ts, passedEnding regex built from EXITED). Nothing rejected, nothing blocked on a person, no conflicts with main. CI passed on the head commit. Hand check in the app still due after release.

<!-- comment 2026-12-01T14:12:45.113Z -->

Pull request #514 merged: Draw a job on the Claude screen as a live status card https://github.com/naeemba/dashboard/pull/514
