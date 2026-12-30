---
id: a2b55e13-bf70-4216-9227-3e63bf748414
title: "[Improve] Board columns are at least 280px wide"
column: Backlog
order: 133
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-30T14:05:10.089Z
updatedAt: 2026-12-30T14:05:10.090Z
---

- Now: a column can shrink to 200px, the minimum since pull request #858. That is still too low: card texts are squeezed and cut.
- Better: a column is never narrower than 280px. When the columns do not fit, the board scrolls sideways, as it does today.
- If we leave it: card texts stay hard to read whenever the columns are at their minimum width.
- Where: `.board-column` in `src/renderer/board/board.css`
- Found in: https://github.com/naeemba/dashboard/pull/858
