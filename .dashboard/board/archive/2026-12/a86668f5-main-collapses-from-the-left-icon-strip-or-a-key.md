---
id: a86668f5-d16e-482b-95e2-b5a3ac98de15
title: Main collapses, from the left icon strip or a key
column: Done
order: 820
priority: high
milestone: v3/main on the left
parent: null
branch: main-collapses-from-the-left-icon-strip-or
pullRequest: 831
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-28T18:49:26.047Z
updatedAt: 2026-12-28T22:55:33.340Z
finishedAt: 2026-12-28T22:55:33.340Z
---

One key, or a button for main at the top of the rail, collapses main so the view has the full width, and brings it back. The button carries main's state dot, so you see main working or waiting on you while it is hidden.

Words: main is the project's main session. The view is what the right side shows: Terminals (the workers), nvim, Board, Notes, Browser or Files. The rail is the strip of icons down the left edge of every page. Numbers are the spec's.

## Done when

- 6. Main collapses and comes back by one key, or a button for main at the top of the rail. Collapsed, the view has the full width and nothing of main is left beside it.
- 7. Collapsed is one state for the project: collapse on the board, go to Files, and main is still collapsed.
- 8. The button on the rail has main's state dot, with today's colours: yellow working, red waiting on you, green done. It shows whether main is open or collapsed.
- 9. Collapsing main does not stop it. A turn that runs goes on, and a queued message is sent.
- 10. Collapsing main while the keyboard is in it moves the keyboard to the view. Bringing main back puts the keyboard in main.
- 11. A main that is collapsed counts as out of sight: when it asks something, you get the notice, the sound and the notification, as for any pane you are not looking at.
- 12. Every way to main brings it back when it is collapsed: the new keys, the rail button, Alt+1, the move-left keys from a worker, a notification and the jump to what needs you. The view beside it stays.
- 5, the collapse. The web page in the Browser view follows its side when main collapses.
- 18, the collapse. Ctrl+Shift+Space, pressed in a view with main collapsed, brings main back first.
- 20. The new key, Ctrl+Shift+\, is in the help dialog and can be changed in settings. The app cannot bind the \ key yet, so this card adds it.
- 21, the collapse. Each project keeps whether main is collapsed, when you switch project and after a restart.
- 22. A project saved by an older version opens with main showing and the width it had.
- 23, the second half. A project that opens with main collapsed does not start main's agent until main is brought back.
- 24, the second half. When the last worker closes or folds while main is collapsed, main comes back.
- 25, the collapse. Collapsing main ends the zoom.
- The rail button only opens and collapses: clicked while main is open, it collapses main, even when the keyboard is elsewhere.
- Every project starts with main showing.
- 27. The manager page looks and works as it does today, its section strip and buttons too.
- The keyboard, the drag and the web page's edges are checked by hand in a test copy of the app, never the running one.
- The pull request has pictures of the board with main open and collapsed.

## Not included

- The view icons and the + button.
- Collapsing main by itself in a narrow window.

## Spec

docs/app/main-on-the-left-spec.md, approved 2026-12-28.

## After

c3b02cec-4a29-41a6-9bc3-cf619d115393 (Main stays on the left beside every project view)

<!-- comment 2026-12-28T21:36:49.503Z -->

Also fix here, found by hand on #829: on Terminals, a click on the empty space in the worker list while the keyboard is in main takes the caret out of main's box; the status still says main, but typed letters are lost. #829 fixed the same for the margin round the notes (fb9a7d826). Ctrl+Shift+Space skips a folded worker, and stays in main when all are folded: with main collapsed and every worker folded, main comes back (24).

<!-- comment 2026-12-28T22:05:31.993Z -->

Pull request #831 opened: [Feat] Collapse main from the left icon strip or by a key https://github.com/naeemba/dashboard/pull/831

<!-- comment 2026-12-28T22:31:09.281Z -->

Review loop on #831 converged, ready to merge: 2 rounds, 2 findings fixed (599650a65 the terminals view broke the layout when main collapsed; b0b142a40 two comments rewrapped), none rejected, nothing open. CI passed on the head commit, no conflict with main.

<!-- comment 2026-12-28T22:54:06.315Z -->

Hand check of #831 done in throwaway copies with no login; ready to merge. One bug found and fixed (2221e1a36): after a restart whose worker did not come back, main showed but typed letters were lost, with main open too. Everything else asked for passed, main working and asking while collapsed included, with a stand-in agent. Not tried: a real agent's turn, hearing the sound or seeing the banner on a desktop, macOS and Windows. CI passed on 2221e1a36. That commit came after the review loop, so no review round has read it.

<!-- comment 2026-12-28T22:55:33.223Z -->

Pull request #831 merged: [Feat] Collapse main from the left icon strip or by a key https://github.com/naeemba/dashboard/pull/831
