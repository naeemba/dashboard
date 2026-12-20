---
id: 644f5b24-4554-4f97-a450-c45dacd6e408
title: A ship leaves main's board.json the way it found it
column: Done
order: 57
priority: medium
parent: null
branch: readboard-turns-a-failed-read-into-an-empty
pullRequest: 62
createdAt: 2026-09-28T10:21:13.606Z
updatedAt: 2026-09-28T11:36:24.232Z
finishedAt: 2026-09-28T11:36:24.232Z
---

A ship moves the card into Ship on main's board and, when it works, moves it back to the bottom of its old column with a new updatedAt. Both are saved, so every ship left board.json dirty in the project checkout and the next git pull conflicted. The card now goes back to the row it came from, as it was, so a ship that works leaves the file byte for byte unchanged.

<!-- comment 2026-09-28T11:36:24.232Z -->

Shipped in PR #62: a ship that works puts the card back in its old row unchanged, so board.json stays clean. Ships from both views share one list per project, and a card goes home only after the file is read again.
