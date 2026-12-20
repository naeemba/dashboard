---
id: 461ac540-d2e9-457f-9465-85200a00ccd6
title: readBoard swallows every read failure into an empty board
column: Done
order: 10
priority: high
parent: null
updatedAt: 2026-09-28T09:15:54.611Z
finishedAt: 2026-09-28T09:15:54.611Z
---

readNotes now rethrows anything that is not ENOENT, and readBoard one file over still does not: every failure comes back as { board: emptyBoard(), brokenFile: null }. A missing file is "no board yet" and that is right; EMFILE with five ptys and an editor open per project, an EIO off a network folder, or a permission that changed underneath is not.

What it looks like: you open a project whose board holds forty cards. The read fails. The board draws empty with no message, because brokenFile is null and readAgain cannot tell that from a project nobody has made a card in. You assume you are on the wrong project, press n, and type a card title. apply sees the board move and calls save(), and writeBoard replaces board.json with one card. The forty are gone and nothing on screen said a word.

The shape is readNotes's — if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; — and readAgain already has the catch that reports it, with render() still running on the board in memory, so a failed read leaves the cards you had on screen rather than an empty column.

Its own card rather than part of the notes pull request because the fix changes a contract every caller on the startup path relies on: renderer.ts and session.ts have to be read along with it. Raised on https://github.com/naeemba/dashboard/pull/43#discussion_r4024308832.
