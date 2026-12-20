---
id: b58f0d69-1df8-408a-ab6d-7894fc1670d3
title: Review a card's worktree diff in tig
column: Cancelled
order: 6
priority: medium
parent: null
updatedAt: 2026-11-09T15:13:11.538Z
finishedAt: 2026-11-09T15:13:11.538Z
---

On a card that has a worktree, one key spawns tig <base>..<branch> in the lowest free pane with the worktree as its working directory, reusing the ship's pane picking. tig comes from Homebrew, so the spawn goes through the login shell like nvim. If no pane is free the key refuses and says so, the same way ship does.
