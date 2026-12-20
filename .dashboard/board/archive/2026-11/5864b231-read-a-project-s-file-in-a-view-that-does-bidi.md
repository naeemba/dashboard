---
id: 5864b231-b04b-436c-9680-c721a740b335
title: Read a project's file in a view that does bidi
column: Cancelled
order: 3
priority: medium
parent: null
createdAt: 2026-09-09T00:00:00.000Z
updatedAt: 2026-11-09T15:12:51.455Z
finishedAt: 2026-11-09T15:12:51.455Z
---

Persian prose cannot be read in a pane and never will be, so the way to read a Persian roadmap or README is a screen the app draws itself -- Chromium lays it out correctly there, and the one rule in index.css already covers every element outside a pane.

The open question the design turns on is how the file is chosen: a picker over the project's folder, or whatever file nvim currently has open.

Keyboard-first, so it is a row in actions.ts and a section in help.ts.

Related: the notes mode card is this same screen for a file the app owns. This one is for a file the project owns.
