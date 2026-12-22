---
id: dc8d262b-561f-4b9c-b864-f153f22433bd
title: "Right-to-left text: fixed everywhere the app draws it, never in a pane"
column: Done
order: 606
priority: low
parent: null
branch: rtl-text-lays-out
pullRequest: 21
updatedAt: 2026-09-09T00:00:00.000Z
finishedAt: 2026-09-09T00:00:00.000Z
---

Reproduced, and it splits in two. The app's own text is fixed. A pane cannot be.

What was wrong where we draw it: nothing in the app ever asked for bidi, so a Persian note ending in a full stop drew the stop at the far left of the line and the sentence read as though it began with a period. One rule now asks -- `body *:not(.pane, .pane *) { unicode-bidi: plaintext }` in index.css. Every element rather than a list of the ones holding typed text, because unicode-bidi does not inherit; the list version was written first and already missed the title bar, the column headings, the settings row, the card detail's column names, the branch line and the Directory-not-found path, and would have missed the notes page next. Order only, so the columns still line up; the four boxes you type into carry dir="auto", which turns the box round as well. The manager's arrow became a span of its own -- sharing the name's span it crossed to the far side of a Persian name and stopped lining up with the row above.

What cannot be fixed: anything inside a pane. xterm.js lays out a grid of cells and reorders nothing, and nvim does not do bidi either -- `:help rileft` says so outright. Writing the algorithm into the grid ourselves is the trap: once screen column 5 is no longer buffer cell 5, the cursor, the selection and the mouse all lie, and you click a word and land four characters away. Not worth reopening. `:set rightleft` only helps a file with no English in it, and the webgl renderer's character joiner would leave the cursor wrong regardless.

So Persian prose belongs on a screen the app draws, not in a pane. That is an argument for the notes mode card, and a card worth writing for reading a project's file in a bidi view. PR #21.

Three ways of fixing it inside a pane were tried and none of them works. Written down so the next person does not spend the afternoon again.

1. A bidi filter in front of the pane -- fribidi, which is the Unicode algorithm as a command line tool and is one brew install away. It reorders the text before the terminal sees it. It fights whatever reordering is already going on, and the two together are a different kind of wrong rather than a fix. Also useless for nvim by construction: nvim addresses the cursor per cell, so a filter in the pipe has no line to reorder.
2. xterm.js's character joiner on the webgl renderer, which is the one API that hands several cells to the text shaper as a single run. Loaded the addon, registered a joiner over every right-to-left run, and the output was identical to the default renderer's. It merges draw calls; it does not change the base direction, and the base direction is what puts the words in the wrong order.
3. An option somewhere in xterm.js. There is none: grep the v6 typings for bidi, rtl and direction and there are no hits.

So the only version that could work is bidi in our own renderer -- reorder each row for display and keep a map between visual and logical columns so the cursor, the selection and the mouse stay honest. That map is the whole job. Without it you put the cursor at the start of a Persian word in nvim, press x, and the character that disappears is from the other end of the word. And nvim would still be half wrong, because nvim does its own layout in logical columns -- where the line wraps, where a table column starts -- so reordering the display leaves nvim's idea of the line and what you see disagreeing.

If it is ever wanted, the narrow version is the one to attempt: display-order reordering only, read-only, behind a setting that is off by default. Good enough for cat, bat, less and an agent's output; explicitly not for nvim. Days of work, and it may come out worse than the honest breakage we have. Not chosen.
