---
id: c3b02cec-4a29-41a6-9bc3-cf619d115393
title: Main stays on the left beside every project view
column: Done
order: 819
priority: high
milestone: v3/main on the left
parent: null
branch: main-stays-on-the-left-beside-every-project
pullRequest: 829
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-28T18:49:13.877Z
updatedAt: 2026-12-28T21:37:31.754Z
finishedAt: 2026-12-28T21:37:31.754Z
---

Open the board, a file, notes, nvim or the browser and main stays on the left, with the view on the right. A key moves the keyboard between the two sides.

Words: main is the project's main session. The view is what the right side shows: Terminals (the workers), nvim, Board, Notes, Browser or Files. The rail is the strip of icons down the left edge of every page. Numbers are the spec's.

## Done when

- 1. On a project page main is on the left and the view on the right, whichever view is chosen. Terminals shows the workers alone on its side.
- 2. Switching views changes only the right side. Main keeps its scroll position and a half-typed message, and does not move.
- 3. The line between main and the view drags in every view. There is one width for the project, the same in all six. Neither side goes under a fifth of the room the two share.
- 4. The grow and shrink keys, pressed in main, move that line in every view.
- 5, without the collapse. The web page in the Browser view follows its side when the line moves. It never covers main.
- 14, the status text. It describes the side that has the keyboard.
- 16. A view's key shows that view and puts the keyboard in it. Pressed in main for the view already on the right, it moves the keyboard there.
- 17. A view's key pressed inside that same view still goes to what is in it: Ctrl+N in nvim completes a word.
- 18, without the collapse. One new key, Ctrl+Shift+Space, moves the keyboard between main and the view. On Terminals it returns to the worker you were last in.
- 19. With the keyboard in main, the message box and the conversation have all their keys, whichever view is beside it. The move-right keys go to the view. The keys that act on workers do so on Terminals only, and do nothing beside another view.
- 20. The new key is in the help dialog and can be changed in settings.
- 21, without the collapse. Each project keeps its view, its width and which side had the keyboard, when you switch project and after a restart.
- 23, the first half. Main's agent starts the first time main is on screen, in any view.
- 25, without the collapse. Zooming a pane still fills the page with it, main or a worker. Choosing a view or moving to the other side ends the zoom.
- Alt+1 goes to main from the workers only, as today. In the other views it stays the view's own.
- 26. The changes panel still opens to the right of the workers, on Terminals only, and takes its room from both main and the workers, as today.
- 27. The manager page looks and works as it does today, its section strip and buttons too.
- The keyboard, the drag and the web page's edges are checked by hand in a test copy of the app, never the running one.
- The pull request has pictures of the board, Files and the browser beside main.

## Not included

- Collapsing main.
- The view icons in the project row: the buttons at the foot stay for now.
- Anything special for a narrow window: both sides get narrower.
- The new look.

## Spec

docs/app/main-on-the-left-spec.md, approved 2026-12-28.

## After

3268e960-0c0c-40c3-a634-7105dcc1936b (Main becomes part of the project page)

<!-- comment 2026-12-28T19:16:38.326Z -->

From the first card (#828): renderer.ts and page-sync.ts still start main's session on Terminals only. Until they use standsBesideMain from page-sides.ts, a project opened on its board shows main without starting it (requirement 23).

<!-- comment 2026-12-28T20:14:30.901Z -->

Pull request #829 opened: Main stays on the left beside every view of a project https://github.com/naeemba/dashboard/pull/829

<!-- comment 2026-12-28T20:36:03.209Z -->

Review loop on #829 converged after 2 rounds: 8 findings fixed, none rejected, none open. CI passed on the head commit 8c5ac9e57. Ready to merge. One detail to know: going to the workers now passes over a folded worker, and stays in main when all are folded.

<!-- comment 2026-12-28T20:45:05.222Z -->

Hand check of #829 in a test copy, no login in it: everything asked for worked except one thing. After a click on the margin round the notes, the status said notes but typed letters went nowhere (the same at nvim's thin edge). Fixed and pushed in fb9a7d826, then every check repeated on the fixed build. pnpm check passes; CI is running on the new head.

<!-- comment 2026-12-28T21:37:31.601Z -->

Pull request #829 merged: Main stays on the left beside every view of a project https://github.com/naeemba/dashboard/pull/829
