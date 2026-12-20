---
id: 267d7e0d-86da-4a4f-81a4-70c93765a785
title: The board's card view is wider and shows a card's data in a readable layout
column: Done
order: 575
priority: medium
parent: null
branch: the-board-s-card-view-is-wider-and-shows-a
pullRequest: 676
createdAt: 2026-12-20T16:03:52.500Z
updatedAt: 2026-12-20T19:16:44.627Z
finishedAt: 2026-12-20T19:16:44.627Z
---

The card view (opened by click or Enter on a board card, #651) is a narrow column. The title wraps over three lines. The details are one grey line where the branch is cut off (research-v3-agent-runtimes-behind-one-inter). The notes are plain text, so numbered lists and backticked code read as one wall (screenshot 2026-12-20, card "Research (v3): agent runtimes...").

Want:
- Wider: about an editor's width, e.g. min(960px, 85vw), and most of the window's height, still a layer over the board (browser-rule-1).
- A details block of labelled fields, not one line: column, priority as a coloured chip, branch in full (copyable), pull request as a link with its state, parent card, created and edited dates (relative, exact on hover).
- Notes and comments rendered as Markdown through the chat's renderMarkdown (lists, code, links, rtl blocks): the same renderer, not a second one.
- Comments as their own section below the notes, each with its time, newest last.
- Keyboard first: scrolling, the existing edit and close keys, and every link reachable without the mouse; the help dialog's blurb updated if a key changes (keys-rule-2).

Docs: the board feature README; screenshots via scripts/performance/screenshot.mjs.

<!-- comment 2026-12-20T18:55:43.150Z -->

Pull request #676 opened: The board's card window is wider, with labelled fields and Markdown notes https://github.com/naeemba/dashboard/pull/676

<!-- comment 2026-12-20T19:15:45.061Z -->

Review loop converged, ready to merge: 3 rounds, 7 findings fixed and none rejected (arrow keys now start on the nearest row on screen in either direction, a click highlights only one row, priority border shorthand, stale comments; the start-row choice is now a tested pure function). CI passed on the head commit. Nothing is left open.

<!-- comment 2026-12-20T19:16:44.520Z -->

Pull request #676 merged: The board's card window is wider, with labelled fields and Markdown notes https://github.com/naeemba/dashboard/pull/676
