---
id: 21907d38-4980-46c2-841c-70313cbc3a96
title: The project views are icons in the project row
column: Done
order: 822
priority: high
milestone: v3/main on the left
parent: null
branch: the-project-views-are-icons-in-the-project
pullRequest: 834
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-28T18:49:48.786Z
updatedAt: 2026-12-29T00:22:33.158Z
finishedAt: 2026-12-29T00:22:33.158Z
---

The six view buttons at the foot of the window become six icons at the right end of the project row, with the name and key on hover.

Words: main is the project's main session. The view is what the right side shows: Terminals (the workers), nvim, Board, Notes, Browser or Files. The rail is the strip of icons down the left edge of every page. Numbers are the spec's.

## Done when

- 13. The six views are icons at the right end of the project row, the chosen one marked. The name and its key show on hover. A view whose feature is off has no icon, as today.
- 14. The view buttons at the foot of the window are gone from project pages. The status text stays.
- The "waiting on you" notice stays in the project row, to the left of the view icons.
- The manager page keeps its section strip and buttons.
- The pull request has pictures of the row with one project open and with several.

## Not included

- The new look: drawn in today's style.

## Spec

docs/app/main-on-the-left-spec.md, approved 2026-12-28.

## After

3cc2d13a-f210-4f29-b2e3-4a92ce6e45de (One + button)

<!-- comment 2026-12-28T23:26:34.876Z -->

After the pull request is open, and before you end your turn, run /review-loop with only the pull request number and this card's id, nothing more. Let it finish, then end your turn with your own report and what the loop returned, in full. The app starts its own review after that, as usual. By-hand checks run in a test copy of the app, without copying the Claude login into it.

<!-- comment 2026-12-28T23:28:11.503Z -->

Changed: do not run /review-loop yourself. Another session runs it.

<!-- comment 2026-12-28T23:37:32.970Z -->

Pull request #834 opened: feat(app): show a project's views as icons in the title row https://github.com/naeemba/dashboard/pull/834

<!-- comment 2026-12-29T00:22:32.984Z -->

Pull request #834 merged: feat(app): show a project's views as icons in the title row https://github.com/naeemba/dashboard/pull/834
