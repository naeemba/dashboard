---
id: e25da295-c6fd-4244-bbe0-39b66cebd58a
title: "[Bug] The `starts` and `cards` measurements put no card in flight"
column: Backlog
order: 139
priority: medium
parent: null
createdAt: 2026-12-31T10:59:11.083Z
updatedAt: 2026-12-31T10:59:11.083Z
---

- What happens: `shipCards` (scripts/performance/day-measurements.mjs:110) runs `board move $card Ship` on the demo projects alpha and beta. `stage-day.mjs` copies this repository's own board, whose Ship column has an instruction, and nobody has agreed to that instruction in the demo HOME, so each run waits to be read. No worktree and no agent is made, yet `measure.mjs starts` and `measure.mjs cards` still print normal-looking numbers, which look like a speed-up beside an earlier run. Read from the code, not run. It was so before pull request #875 (since Ship got an instruction, 2026-12-30); after it, a move into Ship by name starts nothing on any board.
- What should happen: the cards are really in flight. Use `board ship $card` instead of the move, reword the comments at lines 101 and 191, and stop with an error when no worktree was made.
- How to see it: stage the day demo and run `measure.mjs cards`; `in-flight` prints no worktrees beyond the ones staged.
- Where: scripts/performance/day-measurements.mjs
- Found in: https://github.com/naeemba/dashboard/pull/875
