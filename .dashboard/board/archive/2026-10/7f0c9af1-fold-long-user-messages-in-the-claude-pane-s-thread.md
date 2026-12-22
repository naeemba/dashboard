---
id: 7f0c9af1-6692-4a9f-9607-5a82fe565565
title: Fold long user messages in the Claude pane's thread
column: Done
order: 16.059701492537314
priority: high
parent: null
branch: work-board-card-7f0c9af1-6692-4a9f-9607-5a8
pullRequest: 102
updatedAt: 2026-10-31T22:21:00.778Z
finishedAt: 2026-10-31T22:21:00.778Z
---

A user message over about 12 lines (a pasted log) shows its first 6 lines and a "… N more lines" row; a click on it, or the unfold key on the selected entry, opens it, like a tool call. Claude still gets the full text. Only the thread; the box is unchanged. Today chat-entries.ts:152 draws the whole text. Rule in a small module with a test.

<!-- comment 2026-10-31T22:21:00.778Z -->

PR #102 merged: a message you send over 12 lines shows its first 6 lines and a "… N more lines" row that a click or the unfold key opens; Claude still gets the whole text. Images and PDF tiles of a folded message stay visible below the fold.
