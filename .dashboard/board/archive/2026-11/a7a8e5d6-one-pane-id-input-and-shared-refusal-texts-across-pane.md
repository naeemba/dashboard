---
id: a7a8e5d6-7afb-4bff-813a-7e7d7b70e937
title: One pane-id input and shared refusal texts across pane, browser and card actions
column: Done
order: 380
priority: medium
parent: null
branch: one-pane-id-input-and-shared-refusal-texts
pullRequest: 460
createdAt: 2026-11-28T21:36:31.354Z
updatedAt: 2026-11-29T01:16:38.838Z
finishedAt: 2026-11-29T01:16:38.838Z
---

Whole-app review 2026-11-29.
Problem: `input: ({ id }) => (isFilledText(id) ? { id } : { refused: 'no pane was given' })` is copied character for character in pane close.ts:59, restart.ts:25 and release.ts:27; the same text appears in dispatch.ts:78, browser target.ts:17, tabs.ts:27 and claims.ts:36. `NO_TAB_NAMED = { refused: 'no tab was named' }` is defined in both target.ts:14 and tabs.ts:42. card.follow (follow.ts:38-39) looks the card up with selectionOf and writes `no card with id ${id}`, a copy of findCard's message (board-cli.ts:130), while card.ship (ship.ts:42) calls findCard.
What happens: change the pane refusal to say which word was missing, or findCard's to suggest `board list`, and only some doors change. `pane close` and `pane release` then say different things for the same empty id, and `board follow` keeps the old not-found line while `board ship` changes.
Root fix: add `paneIdInput` and a `NO_PANE` refusal to the shared input module (pane-input.ts, or actions/input.ts if that move lands first). Use paneIdInput as `input:` in close, restart and release, and NO_PANE in dispatch, target, tabs and claims. Export NO_TAB_NAMED from target.ts and import it in tabs.ts. In follow.ts replace selectionOf and its refusal with findCard(before.board, id), refusing with its message as ship.ts does (bind's cardIds has already made the id whole, so the result is the same).
Deleted: the six copies of the pane text, the second NO_TAB_NAMED and follow's own not-found sentence.
Guard: one test of paneIdInput (empty and whitespace refused with NO_PANE), and a card.follow test for an unknown id giving findCard's text.
Files: src/main/actions/pane/close.ts, src/main/actions/pane/restart.ts, src/main/actions/pane/release.ts, src/main/actions/pane/dispatch.ts, src/main/actions/browser/target.ts, src/main/actions/browser/tabs.ts, src/main/actions/browser/claims.ts, src/main/actions/card/follow.ts, src/main/actions/pane/pane-input.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T00:52:25.681Z -->

Pull request #460 opened: One pane-id check and one sentence each for a missing pane, a missing tab and an unknown card https://github.com/naeemba/dashboard/pull/460

<!-- comment 2026-11-29T01:15:40.338Z -->

Converged, ready to merge. The review loop ran 1 round (floor-addressed) and its 2 threads were fixed: c9d5eaa4 makes the pane-id guard test scan for the pattern itself and narrows what its comment claims; 16c1c74b renames isTerminalPaneId to isCommandPaneId. The final check accepted both. No conflict with main, nothing left open, and CI passed on the head commit. The card's scope and design are unchanged.

<!-- comment 2026-11-29T01:16:38.810Z -->

Pull request #460 merged: One pane-id check and one sentence each for a missing pane, a missing tab and an unknown card https://github.com/naeemba/dashboard/pull/460
