---
id: a8b4d2aa-9f26-43ed-ab23-5b28b6c0c053
title: "Main pane: a tested module splits the conversation into turns"
column: Done
order: 714
priority: medium
parent: null
branch: main-pane-a-tested-module-splits-the-conver
pullRequest: 707
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-22T11:20:48.536Z
updatedAt: 2026-12-22T12:31:26.789Z
finishedAt: 2026-12-22T12:31:26.789Z
---

Part of the main-pane summary view (research comment on card b5bdf4ea: concepts, mockups, sources). The user decided 2026-12-22: the summary view is the default, the choice remembered per screen. Step 1. A decision module (src/renderer/chat or src/shared/chat) that splits the Claude screen's conversation into turns: what the person asked (or the notice that woke main), the work in between (tool runs, commands, worker notices, with counts and duration), and main's last message of the turn. An open question or permission is its own item, never folded. Tests for each shape. No view change. Docs: docs/chat/README.md.

<!-- comment 2026-12-22T11:28:03.002Z -->

Pull request #707 opened: Split the Claude screen's conversation into turns https://github.com/naeemba/dashboard/pull/707

<!-- comment 2026-12-22T11:46:33.113Z -->

Review loop converged in 2 rounds, ready to merge. Fixed: a notice's time stamp hid the date change on the next reply (87923dcbb); startsTurn moved to shared, chat-turns uses failedEnding, two comments rewritten (802db0296); previousAt comment clarified (429ecbd96). Main merged in (chat-job.ts conflict resolved). CI green on the head commit. Nothing open.

<!-- comment 2026-12-22T12:31:26.716Z -->

Pull request #707 merged: Split the Claude screen's conversation into turns https://github.com/naeemba/dashboard/pull/707
