---
id: 0f01a439-eab1-43d2-90a0-39c4161fed10
title: Add a manager page as the first tab, giving an overview across projects
column: Done
order: 35
priority: medium
parent: null
updatedAt: 2026-09-14T11:40:34.580Z
finishedAt: 2026-09-14T11:40:34.580Z
---

A manager for the dashboard app itself, distinct from the other projects. It sits as the first tab, like every other project, but instead of five shells it shows an overview: what is happening, what is waiting on us, everything.

Done — every one of its nine subtasks shipped. What the page is now, in the order it arrived:

- A first tab that is not a project, holding a list rather than panes. #17
- One row per project, with each project's lists inside it. #18
- The waiting list, with Enter jumping to the pane that is asking. #18
- Dead panes said out loud on the row. #18
- A waiting row carries the pane's last five lines, and a character typed on it goes to that pty. #22
- Ctrl+B on the manager stacks one board per open project, edited where it sits. #23
- Send one command to many panes. #30
- Every pane is a row, quiet ones included, with what it last printed and how long ago. #29
- A strip of three sections along the top — general, board, command — walked by Alt+H and Alt+L. Behind the third: one shell command run across the projects you mark, one row per project saying how it exited. #28

The open question the card was written around — what exactly goes on the page — is answered by the nine above and needs no further review.

The loose end its last subtask named, that projects start collapsed rather than showing every pane, is not true any more: #29 gave every pane a row, and there is no collapse left in manager.ts or manager-view.ts.

Known cost, recorded in CLAUDE.md and not a bug to chase: on a project's own board Ctrl+H lists the three keys that belong only to the manager, and pressing them there does nothing.
