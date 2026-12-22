---
id: 0ee3a66e-b01d-4cdb-b870-e44420880ad4
title: "Main pane chat: fold worker reports, render notice markdown, quiet held notices, better typography"
column: Done
order: 16.860696517412936
priority: high
parent: null
branch: main-pane-chat-fold-worker-reports-render-n
pullRequest: 621
createdAt: 2026-12-09T11:18:14.783Z
updatedAt: 2026-12-09T11:46:41.228Z
finishedAt: 2026-12-09T11:46:41.228Z
---

Items 1–4 of the research on card 8090f977 (read its comment for detail; screenshots of today's look are named there). The person: notices and reports take all the space and bury main's answers and questions; nothing in the pane is nice to look at.

1. Fold a worker report ("… has finished its turn …") to one line: worker, pane, status, the report's first sentence; the existing unfold key opens it (no new key). The parsing is a small module beside done-report.ts, with a test (workflow-rule-2).
2. Render a notice's markdown (tables, lists, bold, code, line breaks) and drop the italics (chat-entries.ts:401, chat.css:103).
3. Held "Information only, nothing to answer; held by the app until now:" notices become quiet one-line rows; the heading is not shown.
4. Typography in chat.css: notices smaller (~12.5px), main's replies get an accent line on the left, text capped at ~76 characters, more space between turns.

Keyboard first (conventions-rule-1); help dialog blurb if the screen does something new (keys-rule-2). Screenshots for the pull request from scripts/performance/screenshot.mjs.

<!-- comment 2026-12-09T11:28:41.063Z -->

Pull request #621 opened: Chat: fold worker reports, draw notice markdown, quiet held notices, better typography https://github.com/naeemba/dashboard/pull/621

<!-- comment 2026-12-09T11:45:53.851Z -->

Review loop converged in 3 rounds, ready to merge. Fixed: unfolded event title stayed truncated (11d651ee), folded line kept raw markdown, now uses the marked lexer (0f7a28dd), nested list/quote blocks ran together in the folded line (3e293afb), README reflowed to 100 columns (328bf82c). Nothing rejected, nothing open. CI passed on the head commit.

<!-- comment 2026-12-09T11:46:41.183Z -->

Pull request #621 merged: Chat: fold worker reports, draw notice markdown, quiet held notices, better typography https://github.com/naeemba/dashboard/pull/621
