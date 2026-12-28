---
id: 7e121503-eccc-4049-9053-72c691c3223b
title: "Links and files in the app: a small dropdown button beside them, to open in the editor, the browser, or copy"
column: Backlog
order: 104
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-28T15:33:11.249Z
updatedAt: 2026-12-28T15:33:36.079Z
---

Asked for by the person, 2026-12-28. Not to be started until they say so.

Links, files and the like shown in the app get a small dropdown button beside them. It asks where to open the thing:
- in the editor
- in the project's browser
- copy

It is a choice made for one link or file at a time. It is separate from the 'Open files in' setting (editor.code, #818), which stays as it is.

To settle with the person before building:
- Which places get the button: links and paths in a Claude screen, Files, Explorer, quick open, diffs, cards, pages. Text in a terminal pane is drawn by the terminal, so a button beside it may not be possible there.
- What copy copies: the path, the link, or the file's content.
- Which choices show for what: a web link has no editor, and a code file in the browser is plain text.

Holds from the project's rules: every choice is reachable from the keyboard (conventions-rule-1), and a new key or screen change updates help.ts (keys-rule-2).

Found while discussing it: the Files view already renders Markdown, images and PDFs, so the browser choice matters most for HTML files. Alt+V already opens a single file in VS Code.

<!-- comment 2026-12-28T15:33:36.079Z -->

Not started on purpose: waits for the person's word.
