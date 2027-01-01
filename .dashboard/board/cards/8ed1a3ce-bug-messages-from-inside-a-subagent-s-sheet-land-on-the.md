---
id: 8ed1a3ce-b95a-4eff-ad97-20fa7a1a715d
title: "[Bug] Messages from inside a subagent's sheet land on the blurred status line"
column: Backlog
order: 161
priority: low
parent: null
createdAt: 2027-01-01T16:15:59.060Z
updatedAt: 2027-01-01T16:15:59.061Z
---

- What happens: "Copied ..." (or "Not copied: ...") goes to the status line, which is blurred behind the sheet, so you cannot read whether it was copied.
- What should happen: the message can be read while the sheet is open, for example in the note under the sheet's title that #901 adds for the image and copy keys.
- How to see it: open a subagent's conversation (Alt+A, Enter), open the small menu beside a link in it and choose "Copy the link" or "Copy the path".
- Where: `src/renderer/chat/chat-agents-view.ts`, the `openMenu` ports (`...say` passes the main `onNotice` and `onError`), and `openLinkMenu` in `src/renderer/chat/chat-link-menu.ts`.
- Found in: the review of https://github.com/naeemba/dashboard/pull/901. It was there before that change, and was left out of it on purpose.
