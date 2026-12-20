---
id: f1b344b2-59bf-4349-b410-63177f61c3a2
title: Send one command to many panes
column: Done
order: 32
priority: medium
parent: 0f01a439-eab1-43d2-90a0-39c4161fed10
branch: send-one-command-to-many-panes
pullRequest: 30
finishedAt: 2026-12-20T12:55:19.979Z
---

Shipped in PR #30. Mark projects on the command screen, type a command once, and Cmd+Enter types it into one free pane of each of them — `git pull` in five repos for one keystroke. Enter is unchanged: a process per project, with the exit codes collected in the rows.

Projects, not panes. The screen already marks projects, so both ways ask the same question and neither can run somewhere the other would have left out.

A free pane is one that has not exited and shows no sign of an agent on it. paneUse reads the two signs it can: looksBusy for an agent still working, and the bell for one that has stopped to ask you something — that second one prints no spinner and no `esc to interrupt`, and is usually pane 1, so without it the command would be submitted as the answer to the agent's question.

What it deliberately does not answer: whether a pane is at a shell prompt. Two kinds of pane count as free and take the line. One running a dev server, a tail, psql or vim. And one whose agent asked you something you have already looked at — going to a pane clears its bell, so the mark is off and the question prints neither busy pattern. Both need the same thing to close: shell integration this app does not have. A longer-lived flag only moves the question to when it clears, and there is no answer to that either. Which is what this card said to decide before building — decided: ship without it, and say so in the help blurb rather than let the words promise more than the code does.

A project that got nothing is named rather than counted, and the two reasons are kept apart: `no free pane in api, web` sends you to look at panes, `api is gone` sends you to reopen a folder.

renderer.ts was at the 600-line ceiling, so this split first: src/pane.ts now holds what a pane is and what can be read off it — the Pane type, the screen readers, and paneUse — with a test. renderer.ts is 587 code lines.
