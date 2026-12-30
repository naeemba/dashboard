---
id: a2b55e13-bf70-4216-9227-3e63bf748414
title: "[Improve] Board columns are at least 280px wide"
column: Done
order: 838
priority: medium
milestone: v3
parent: null
branch: improve-board-columns-are-at-least-280px-wi
pullRequest: 859
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-30T14:05:10.089Z
updatedAt: 2026-12-30T14:18:57.145Z
finishedAt: 2026-12-30T14:18:57.145Z
---

- Now: a column can shrink to 200px, the minimum since pull request #858. That is still too low: card texts are squeezed and cut.
- Better: a column is never narrower than 280px. When the columns do not fit, the board scrolls sideways, as it does today.
- If we leave it: card texts stay hard to read whenever the columns are at their minimum width.
- Where: `.board-column` in `src/renderer/board/board.css`
- Found in: https://github.com/naeemba/dashboard/pull/858

<!-- comment 2026-12-30T14:11:04.767Z -->

Opened https://github.com/naeemba/dashboard/pull/859. min-width of .board-column in src/renderer/board/board.css goes from 200px to 280px; docs/board README and history updated. pnpm check passes (9760 tests). Seen in the demo app at 1200px with main beside the board, default theme and Mocha: wider columns, the board scrolls sideways. The 280px is inside the padding and border, so a column at its minimum draws about 302px wide. No new test: CSS only, no DOM test environment. The PR is not reviewed yet, and CI was not waited for.

<!-- comment 2026-12-30T14:11:09.312Z -->

Ship passed: Board columns are at least 280px wide, in pull request #859. pnpm check passes and the demo app shows the wider columns with sideways scrolling; CI and review are still to come.

<!-- comment 2026-12-30T14:11:51.385Z -->

Pull request #859 opened: [Improve] Make board columns at least 280px wide https://github.com/naeemba/dashboard/pull/859

<!-- comment 2026-12-30T14:18:14.500Z -->

Review loop on #859: converged, ready to merge. 1 round, no findings, no commits added by the loop, nothing left open. CI passed on the head commit and there is no conflict with main. The change is as the card asked: columns at least 280px wide, sideways scrolling kept.

<!-- comment 2026-12-30T14:18:57.145Z -->

Pull request #859 merged: [Improve] Make board columns at least 280px wide https://github.com/naeemba/dashboard/pull/859
