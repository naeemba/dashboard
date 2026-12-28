---
id: 3268e960-0c0c-40c3-a634-7105dcc1936b
title: Main becomes part of the project page, with nothing changed on screen
column: Done
order: 818
priority: high
milestone: v3/main on the left
parent: null
branch: main-becomes-part-of-the-project-page-with
pullRequest: 828
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-28T18:49:02.573Z
updatedAt: 2026-12-28T19:45:31.797Z
finishedAt: 2026-12-28T19:45:31.797Z
---

Today main lives inside the Terminals view, so it goes away with it. Move it out once, to the project page, beside the views, and move the line between main and the workers with it. Nothing changes for the person: main still shows on Terminals only. The rules for the line and for which side has the keyboard go in one small module with a test, which later cards build on.

Words: main is the project's main session. The view is what the right side shows: Terminals (the workers), nvim, Board, Notes, Browser or Files. The rail is the strip of icons down the left edge of every page. Numbers are the spec's.

## Done when

- On every view a project page looks and works as before: the keyboard, the drag of the line, the resize keys, folding, the drawer.
- A project saved before this opens with the width and the focused pane it had.
- 26. The changes panel still opens to the right of the workers, on Terminals only, and takes its room from both main and the workers, as today.
- 27. The manager page looks and works as it does today, its section strip and buttons too.
- 25, the part that holds today. Zooming a pane still fills the page with it, main or a worker.
- The keyboard, the drag and the web page's edges are checked by hand in a test copy of the app, never the running one.

## Not included

- Main shown beside the other views: the next card.
- Collapsing main, the view icons and the + button.

## Spec

docs/app/main-on-the-left-spec.md, approved 2026-12-28.

## After

Nothing.

<!-- comment 2026-12-28T19:15:31.785Z -->

Pull request #828 opened: Move main out of the Terminals view, onto the project page https://github.com/naeemba/dashboard/pull/828

<!-- comment 2026-12-28T19:31:10.085Z -->

Review of #828 converged, ready to merge. One round: 4 findings (1 low, 3 nits), all fixed, final check accepted all 4 commits. The one visible fix: a zoomed main no longer runs about 6px under the changes panel at its widest (035b18564). CI passed on the head commit 79dad6d32.

<!-- comment 2026-12-28T19:44:04.475Z -->

Walked #828 against main's build in a test copy after the review commits. One mismatch: a zoomed main started 8px further left, caused by 035b18564. Fixed in aa7288a86; all 33 states now match, and CI passed on that commit. Ready to merge.

<!-- comment 2026-12-28T19:45:31.621Z -->

Pull request #828 merged: Move main out of the Terminals view, onto the project page https://github.com/naeemba/dashboard/pull/828
