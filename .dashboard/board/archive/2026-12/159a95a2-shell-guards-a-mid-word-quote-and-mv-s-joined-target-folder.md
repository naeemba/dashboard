---
id: 159a95a2-9a07-4ea9-9213-59ec404a95f4
title: "Shell guards: a mid-word quote and mv's joined target folder get past them (#534)"
column: Done
order: 531
priority: medium
parent: null
branch: shell-guards-a-mid-word-quote-and-mv-s-join
pullRequest: 627
createdAt: 2026-12-09T11:47:15.543Z
updatedAt: 2026-12-09T14:28:42.923Z
finishedAt: 2026-12-09T14:28:42.923Z
---

GitHub issue #534 (gh issue view 534 for the full text and review links). Check main first: if a bullet is already fixed, say so on the issue.

- A quote in the middle of a word hides the path from both shell guards: `touch "$HOME"/.claude/x`, `cp a "$HOME"/.claude/x`, `cp a ~/".claude"/x`, `cp -t"$HOME"/.claude a` are let through. `wordsOf` (src/main/workflow/hook-answer.ts) only strips quotes at a word's ends. Remove quotes across the whole word where words are read (makes `joinedValue` unnecessary).
- `mv a --target-directory=$HOME/.claude` and `mv -t~/.claude a` are let through: `mv` is in `CHANGES_EACH`, which reads only non-flag operands. Read its target through the `-t` handling `copiedInto` has.

Tests for each case. The PR says "Closes #534".

<!-- comment 2026-12-09T14:21:42.479Z -->

Pull request #627 opened: Shared-tooling guard: test the mid-word-quote cp cases from #534 https://github.com/naeemba/dashboard/pull/627

<!-- comment 2026-12-09T14:27:47.904Z -->

Review loop converged in 1 round with 0 findings and no fix commits. CI passed on the head commit. Ready to merge. Both #534 bullets were already fixed on main by #542; the PR adds the three missing cp test cases and closes #534.

<!-- comment 2026-12-09T14:28:42.866Z -->

Pull request #627 merged: Shared-tooling guard: test the mid-word-quote cp cases from #534 https://github.com/naeemba/dashboard/pull/627
