---
id: c6bbd9d6-0559-41ae-9833-87c4f6777270
title: "A fourth mode: notes, one page of them per project"
column: Done
order: 42
priority: medium
parent: null
branch: a-fourth-mode-notes-one-page-of-them-per-pr
pullRequest: 43
updatedAt: 2026-09-16T08:00:32.203Z
finishedAt: 2026-09-16T08:00:32.203Z
---

A project gets somewhere to write things down that are not a card. Free text, one page, kept with the project rather than on the board: `.dashboard/notes.md` beside board.json, so it commits or is ignored with everything else the dashboard keeps about a project.

It is a mode like the other three, which means it is a row in actions.ts, a fourth entry in the views record, and a fourth Mode in modes.ts -- session.ts checks a restored mode against that same list, so a saved page comes back on the notes screen the way it comes back on the board. Ctrl+T, Ctrl+N and Ctrl+B are taken and Ctrl+N is the obvious letter, so the default binding needs choosing.

Two rules it has to keep. The mode key passes through to the pane once you are already in the mode. And the editor reads event.key for itself, so it needs the isModified guard or a modified key does something in it that it was never meant to.

Ctrl+H is part of the change: a new section with its own blurb saying what the screen is.

It inherits bidi for free: the one rule in index.css covers every element outside a pane, so a page of Persian notes reads correctly the day the mode exists. The editor is a box you type into, so it carries dir="auto" like the other four.

<!-- comment 2026-09-16T08:00:32.203Z -->

Shipped in PR #43. A fourth project view: one textarea filling the page, kept in .dashboard/notes.md beside the board. Ctrl+Shift+N — N names the mode, Ctrl+N is nvim's, and xterm sends no bytes for Ctrl+Shift with a letter so the panes lose nothing. No save key: written 400ms after you stop typing and again when you leave, read back on every arrival so an edit made in a pane shows up. The isModified guard the card asked for is not there because there is no handler to guard — the screen has no key of its own, so nothing reads event.key. MODE_KEYS became PROJECT_MODES, which is what session.ts was really asking it, and writeBoard's temp-then-rename came out as replaceFile so notes.md is replaced whole or not at all. Help, README and CLAUDE.md's two hand-kept lists moved with it.
