---
id: df7a6a36-5e19-45bb-b71b-129d7d1774b0
title: One pull request number parser with its refusal in board.ts
column: Done
order: 368
priority: medium
parent: null
branch: one-pull-request-number-parser-with-its-ref
pullRequest: 446
createdAt: 2026-11-28T21:35:44.000Z
updatedAt: 2026-11-28T23:35:13.896Z
finishedAt: 2026-11-28T23:35:13.896Z
---

Whole-app review 2026-11-29.
Problem: the rule 'empty clears it, anything else must be a pull request number' is written three times. board-cli.ts:98-103: `pullRequest.trim() === '' ? undefined : pullRequestFrom(pullRequest)`, refusing `not a pull request number: ${pullRequest}`. board-state.ts:208 repeats the line. board-view.ts:388-389 writes the inverse (`value.trim() !== '' && pullRequestFrom(value) === null`) and words the refusal differently: `is not a pull request number — write 14 or #14`. pullRequestFrom lives in board.ts:367-373; the empty branch is outside it, so the 'agree by construction' comments do not cover it.
What happens: today the same mistake gets two different messages depending on the door. If the rule changes (accept a pasted PR URL, or '#' alone clears) and one copy is missed, the board box silently keeps the old number while the notice says nothing, or `board set --pull-request` refuses text the app accepts.
Root fix: add to board.ts one function returning `{ pullRequest: number | undefined } | { refused: string }` that owns the empty-clears rule and the one refusal text. board-cli withFields, board-state commitPullRequest and the board-view notice all call it.
Deleted: the three inline conditions and the second refusal wording.
Guard: board.test.ts cases for '', '  ', '14', '#14' and 'abc' (refused, with the text).
Files: src/shared/board/board.ts, src/main/board/board-cli.ts, src/renderer/board/board-state.ts, src/renderer/board/board-view.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T22:10:04.394Z -->

Pull request #446 opened: One pull request reader owns the empty-clears rule and its refusal https://github.com/naeemba/dashboard/pull/446

<!-- comment 2026-11-28T23:34:43.455Z -->

Review loop on #446: converged in 1 round, no findings, no fix commits, no conflicts with main. CI passed on the head commit. Converged, ready to merge.

<!-- comment 2026-11-28T23:35:13.865Z -->

Pull request #446 merged: One pull request reader owns the empty-clears rule and its refusal https://github.com/naeemba/dashboard/pull/446
