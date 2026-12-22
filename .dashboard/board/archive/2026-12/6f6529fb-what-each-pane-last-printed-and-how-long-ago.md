---
id: 6f6529fb-2567-420d-acd7-04fcfea4c2b9
title: What each pane last printed, and how long ago
column: Done
order: 16.980099502487562
priority: medium
parent: 0f01a439-eab1-43d2-90a0-39c4161fed10
branch: pane-last-printed
pullRequest: 29
finishedAt: 2026-12-20T12:55:19.979Z
---

Main sees every byte of every pty. Keep the last non-blank line and the time it arrived, and thirty shells across five projects fit on one screen: `api . terminal 1, 2s ago, 214 tests passed`. The age is the half that earns it -- `quiet 41 minutes` is how you spot the pane you forgot.

The last line is a guess, and the page should not pretend otherwise. Spinners and progress bars redraw one line forever, so the text can be stale in a way the age will not show. Strip the escape codes, take the last line with printable characters in it, and accept it is approximate.

Shipped in pull request 29, branch pane-last-printed. Every pane is a row on the manager, not only the ones asking: a quiet pane gets the one line it last printed and how long ago, a pane that wants something keeps its block of five. The age is stamped where the pty bytes arrive, so a spinner keeps its pane young. Panes are read only for the rows drawn, and a 30s tick keeps the ages from freezing. Answering a pane no longer takes its row off the list, so the empty selection built for that is gone. Open: projects still start collapsed rather than showing every pane at once.
