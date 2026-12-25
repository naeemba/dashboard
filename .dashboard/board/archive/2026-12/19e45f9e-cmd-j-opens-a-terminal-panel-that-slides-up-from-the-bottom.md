---
id: 19e45f9e-cd49-464a-9c7b-3afe0ded48da
title: Cmd+J opens a terminal panel that slides up from the bottom, over everything, resizable
column: Done
order: 778
priority: medium
parent: null
branch: cmd-j-opens-a-terminal-panel-that-slides-up
pullRequest: 780
assignee: benyamin chehrazi
agent: terminal 3
createdAt: 2026-12-25T12:44:52.777Z
updatedAt: 2026-12-25T17:24:02.364Z
finishedAt: 2026-12-25T17:14:14.307Z
---

Benyamin (2026-12-25), like VS Code's Cmd+J panel.

Want:
- Cmd+J (Ctrl+J off mac, if free; check the action tables and what terminals need, since Ctrl+J is newline in shells) toggles a terminal panel that slides up from the bottom of the window and floats over every view (panes, board, notes, browser, Claude screen), not pushing them. As a floating layer it is a child of the body (browser-rule-1), so the browser's native view hides under it.
- Resizable by dragging its top edge, and by keys (keyboard first); height kept across launches, with a min and a max.
- The terminal runs a real shell in the project folder of the page it was opened on (its own shell per project, kept while hidden: closing the panel hides it, the shell keeps running; it survives a quit like other panes if that is cheap, else say so).
- Escape does not close it (shells need Escape); Cmd+J again hides it and gives the keyboard back to what had it.
- A key row in src/shared/keys/actions.ts, help.ts blurb, docs (a new section in docs/panes or its own feature folder), decisions in modules with tests.

<!-- comment 2026-12-25T13:11:47.023Z -->

Pull request #780 opened: Open a terminal panel over any view with Cmd+J https://github.com/naeemba/dashboard/pull/780

<!-- comment 2026-12-25T13:12:07.482Z -->

Pull request #780 opened: Open a terminal panel over any view with Cmd+J https://github.com/naeemba/dashboard/pull/780

<!-- comment 2026-12-25T17:14:14.054Z -->

Pull request #780 merged: Open a terminal panel over any view with Cmd+J https://github.com/naeemba/dashboard/pull/780

<!-- comment 2026-12-25T17:24:02.293Z -->

Pull request #780 merged: Open a terminal panel over any view with Cmd+J https://github.com/naeemba/dashboard/pull/780
