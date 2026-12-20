---
id: 02b53b13-3974-4669-bab2-9b414848b6b1
title: A failed readWorktrees truncates worktrees.json on launch
column: Done
order: 53
priority: medium
parent: null
branch: a-failed-readworktrees-truncates-worktrees
pullRequest: 60
updatedAt: 2026-09-30T09:53:16.928Z
finishedAt: 2026-09-30T09:53:16.928Z
---

readWorktrees in src/worktree-store.ts catches every reason the read can fail into [], and main.ts:88-89 reads it and writes the result straight back at launch:

  let worktrees = withoutPanes(livingEntries(readWorktrees(worktreesFile), existsSync));
  writeWorktrees(worktreesFile, worktrees);

So one EMFILE or EIO at launch empties the file, unconditionally, with nobody pressing a key. Three worktrees in flight disappear from the worktree list, and shipping one of those cards again makes a second branch and a second folder -- the orphan the record exists to prevent.

The same shape PR #46 gave readBoard fixes it: only ENOENT is "nothing recorded yet", everything else throws.

readSession and readSettings should stay swallowing: both fall back to a default that is genuinely right when the file cannot be read, and neither writes that fallback back over the file. readWorktrees is the one that does.

Issue: https://github.com/naeemba/dashboard/issues/47
Review: https://github.com/naeemba/dashboard/pull/46#discussion_r4024618634

<!-- comment 2026-09-30T09:53:16.928Z -->

Worktree kept: uncommitted changes in a-failed-readworktrees-truncates-worktrees, remove it from the worktree list
