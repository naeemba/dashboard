---
id: f18b41cb-2212-460a-bb4f-b3a240eb784b
title: "Manager tab: a board of every open project, editable in place"
column: Done
order: 7
priority: high
parent: 0f01a439-eab1-43d2-90a0-39c4161fed10
branch: manager-cards-board
pullRequest: 23
updatedAt: 2026-09-09T12:23:44.943Z
finishedAt: 2026-09-09T12:23:44.943Z
---

Shipped. Ctrl+B on the manager stacks one board per open project under project headings, and the cards are edited where they sit. Cmd+Up and Cmd+Down on macOS, Ctrl elsewhere, say which project the keys are aimed at — macOS takes Ctrl with an arrow for Mission Control before the app is told, Escape goes back to the pane list.

Not a second board: createBoardView once per project, so every editing key already worked, each project keeps its own undo and writes its own file, and the renderer gained no branch — the view hands back a BoardView, so it sits in the same field and shows in the same mode. The manager page has two views now instead of one. Both screens re-read on arrival and loadBoard clears undo on every read, so neither can undo over the other.

isProjectPage stopped reading the mode. It answered "is this the manager?" with mode !== "manager", and a manager that can sit in board mode counted as a project — saved to the session file, listed in its own waiting list, draggable along the tab strip. It reads the slot, which is the thing about the manager that never moves.

Two rules that were written twice are written once now. heldIndex in clamp-index.ts is how a selection survives the list under it being rebuilt, asked by the manager’s rows and by the boards on its board. SELECTED_CARD is exported from board-view.ts, so the name of the card the keys are on cannot be renamed there and left behind here — nothing would have failed, the selection would just have stopped being scrolled to.

Seeding .dashboard walks its files unconditionally and checks each one on its own, so a folder cloned without its docs gets them back. It runs in front of every read, and this page reads every open project at once, on the process that also pumps the panes.

Known cost: on a project’s own board Ctrl+H lists the three new keys and pressing them there does nothing. Their descriptions say "on the manager". A mode of its own is the only way out, and costs more in MODES, MODE_NAMES, BLURBS, modeLabel and focusMode for the same screen.

No filtering and no file watching — every column and every card, and a card an agent writes while you are looking turns up when you come back. PR #23.
