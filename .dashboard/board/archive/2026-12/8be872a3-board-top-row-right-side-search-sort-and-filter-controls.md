---
id: 8be872a3-d138-42f2-8408-7f9163ec5621
title: "Board top row, right side: search, sort and filter controls; Done shows the last 14 days"
column: Done
order: 737
priority: high
parent: null
branch: board-top-row-right-side-search-sort-and-fi
pullRequest: 733
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-23T00:00:09.376Z
updatedAt: 2026-12-23T01:20:47.068Z
finishedAt: 2026-12-23T01:20:47.068Z
---

Agreed with the user 2026-12-23. The milestones card (6836b5b6) builds the board's top row with only its left side (milestone switcher and status). This fills the right side. The user: "no f, that's important, not visible in the UI" — every control is visible, its key shown on hover and in help.

Want:
1. Right side of the top row: a search box (/ focuses it), a sort menu, a filter button showing how many filters are on with a reset ✕. Today's filter strip that spans the whole width goes; what it says moves into the button.
2. Sort: one for the whole board — priority, last changed, created, or own order (drag/Shift+arrows); Done always newest first.
3. Filter list: quick filters first — `needs me` (Review waiting on the user, a blocked worker, a failed check), `running` (an agent at work on the card), `changed today` — then today's field-by-field filters. Quick filters combine with each other, with field filters and with the milestone shown.
4. The filter and sort stay per project when you leave the board and come back, until reset.
5. Done shows only cards finished in the last 14 days; a search or a filter reaches every card, archived ones too. Cancelled the same. (Replaces card f001d852.)
6. Fits a 15" 1080p laptop at 125–150% scaling (about 1280–1536 px, less with the drawer): sort and filter collapse to icons with counts, then search to an icon; the left side's switcher never hides. Screenshots at 1280, 1536, 1920 px, drawer open and closed, via scripts/performance/screenshot.mjs.
7. Decisions (which cards a quick filter keeps, the 14-day cut, the collapse steps) in modules with tests.
Docs: docs/board README, decision entries; help.ts for the keys.

<!-- comment 2026-12-23T00:34:45.398Z -->

Overlap check: #731 (search dialog) shares board-view.ts openSearch, but changes its searchOverlay options; this card changes only the .then (keeping a picked card the 14-day cut hides drawn). Both append to docs/board/README.md (other paragraphs) and history.md. Going on. Reading of item 1: the top row's search box is the / search dialog's visible door (click or / opens it), so #731's dialog stays the one search.

<!-- comment 2026-12-23T00:43:47.271Z -->

Pull request #733 opened: Board top row: search, one sort, filter button with quick filters; Done shows 14 days https://github.com/naeemba/dashboard/pull/733

<!-- comment 2026-12-23T00:44:45.363Z -->

No review worktree: uncommitted changes in board-top-row-right-side-search-sort-and-fi (src/renderer/board/board-filter.ts, src/renderer/board/board-sort.ts, src/renderer/board/board-toolbar.ts, src/renderer/board/board-view.ts), waiting for the commit

<!-- comment 2026-12-23T01:07:39.384Z -->

Review loop converged, ready to merge. 2 rounds, 10 threads addressed, none rejected, none open. Main merged in at a689a250d to fix a README.md conflict (both texts kept). CI green on a689a250d. The card's scope is unchanged. The reorder refusal under a non-own sort follows item 2.

<!-- comment 2026-12-23T01:20:46.829Z -->

Pull request #733 merged: Board top row: search, one sort, filter button with quick filters; Done shows 14 days https://github.com/naeemba/dashboard/pull/733
