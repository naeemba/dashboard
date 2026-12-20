---
id: 970c2598-be07-4322-9c8d-fee81c95764b
title: readBoard turns a failed read into an empty board
column: Done
order: 56
priority: medium
parent: null
updatedAt: 2026-09-28T09:59:38.926Z
finishedAt: 2026-09-28T09:59:38.926Z
---

src/board-store.ts line 293 catches every reason readFileSync can throw and returns an empty board. A missing file is 'no board yet' and that is right; EMFILE with five ptys and an editor open per project, an EIO off a network folder, or a permission that changed under you are not, and they come back the same way with brokenFile null, so nothing reaches the status bar.

The cost: you open a project whose board holds forty cards, the read fails, the board draws empty with no message. You assume you are on the wrong project, press n and type a card title. apply sees the board move, save() runs, writeBoard replaces board.json with one card, and the forty are gone.

PR #43 fixed exactly this in readNotes (e734d56): rethrow anything that is not ENOENT. readAgain already has the catch that reports it (Board not opened: ...) with render() still running on the board in memory, so a failed read leaves the cards on screen. Its own piece of work because throwing changes a contract every caller on the startup path relies on — renderer.ts and session.ts have to be read with it.

Issue: https://github.com/naeemba/dashboard/issues/45
Review comment: https://github.com/naeemba/dashboard/pull/43#discussion_r4024308832

<!-- comment 2026-09-28T09:59:38.926Z -->

Already shipped in PR #46 (closes #45) and PR #48. Nothing new to build.
