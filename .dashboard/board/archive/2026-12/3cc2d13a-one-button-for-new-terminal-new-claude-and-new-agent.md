---
id: 3cc2d13a-f210-4f29-b2e3-4a92ce6e45de
title: One + button for New Terminal, New Claude and New Agent
column: Done
order: 821
priority: high
milestone: v3/main on the left
parent: null
branch: one-button-for-new-terminal-new-claude-and
pullRequest: 832
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-28T18:49:37.859Z
updatedAt: 2026-12-28T23:26:32.121Z
finishedAt: 2026-12-28T23:26:32.121Z
---

The three buttons at the right end of the project row become one + button that opens a list of the three. Terminals with no worker says so and points to it.

Words: main is the project's main session. The view is what the right side shows: Terminals (the workers), nvim, Board, Notes, Browser or Files. The rail is the strip of icons down the left edge of every page. Numbers are the spec's.

## Done when

- 15. New Terminal, New Claude and New Agent become one **+** button in the project row, which opens a list of the three. The arrow keys walk the list, Enter chooses and Escape closes it. The button and the three keys work on Terminals only, as today.
- 24, the first half. Terminals with no worker says so, and names the + button.
- The manager page keeps what it has today.
- The pull request has pictures of the row, the open list and Terminals with no worker.

## Not included

- The + button on the other views, making a card on the board or a tab in the browser: a later card of its own.
- The view icons: the next card.

## Spec

docs/app/main-on-the-left-spec.md, approved 2026-12-28.

## After

Nothing.

<!-- comment 2026-12-28T22:55:13.144Z -->

Since #831, Terminals with no open worker refuses to collapse main, so main is always beside the empty side this card's text goes on. After the review loop, the hand checks are repeated on the final commit in a test copy of the app, without copying the Claude login into it.

<!-- comment 2026-12-28T23:07:32.454Z -->

Pull request #832 opened: Fold the new-pane buttons into one + menu on a project https://github.com/naeemba/dashboard/pull/832

<!-- comment 2026-12-28T23:26:31.960Z -->

Pull request #832 merged: Fold the new-pane buttons into one + menu on a project https://github.com/naeemba/dashboard/pull/832
