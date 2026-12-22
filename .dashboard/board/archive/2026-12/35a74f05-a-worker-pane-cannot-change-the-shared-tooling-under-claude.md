---
id: 35a74f05-34d2-4c1a-b5b7-d44cecc539ec
title: A worker pane cannot change the shared tooling under ~/.claude
column: Done
order: 16.741293532338307
priority: high
parent: null
branch: a-worker-pane-cannot-change-the-shared-tool
pullRequest: 515
createdAt: 2026-12-02T11:08:10.682Z
updatedAt: 2026-12-02T13:18:12.606Z
finishedAt: 2026-12-02T13:18:12.606Z
---

Retro of 2.66 sessions (2026-12-02): the ledger-cli-ui monthly-check worker edited ~/.claude/workflows/pr-loop.js with sed (21:28-21:29 UTC 2026-12-01) to get its resumed review loop a cache hit, then reverted it. That file is every project's review loop (installed from the claude-pr-loop checkout); for that minute any loop starting anywhere ran the edit.
Fix in the pane guard (the PreToolUse hook every worker goes through): a worker's Edit, Write, NotebookEdit, or a Bash call that writes (sed -i, tee, >, cp/mv/rm onto, python open(...,'w') is out of reach: name what the guard can read) to a path under ~/.claude is refused with a line saying to report the need to its main instead. Resolve symlinks: ~/.claude/workflows, commands, skills, scripts point into other repos (claude-pr-loop, dotfiles), and those targets are refused too. Allowed: the worker's own project memory (~/.claude/projects/<its project>/memory), and reads. Main sessions are not changed by this card. One predicate, exported where the refusal is decided (errors-rule-1), with a test; docs in the feature that owns the guard.

<!-- comment 2026-12-02T11:23:53.249Z -->

Pull request #515 opened: Refuse a worker's writes to ~/.claude and the repositories its links point into https://github.com/naeemba/dashboard/pull/515

<!-- comment 2026-12-02T12:23:02.300Z -->

Review loop: 5 rounds, 18 findings fixed, 0 rejected, CI green on 16c8a069. The low-floor thread left open is hook-answer.ts:150: its notes still name (( n > 3 )) read as a redirect, which refuses a worker a write it never makes. Also open, from an automated security pass the loop did not fix: (1) the board guard moved from a substring regex to shellWrites, so a board write through xargs, find -exec, time or stdbuf that used to be refused may now pass; (2) shared-tooling-guard.ts:58 accepts a memory folder's resolved path by its projects/<dashed>/memory tail alone; (3) the heredoc closing word is read as \w+, which differs from bash for digit-led or quoted delimiters. Design unchanged from the card. Ready for the user to judge and merge.

<!-- comment 2026-12-02T13:18:12.571Z -->

Pull request #515 merged: Refuse a worker's writes to ~/.claude and the folders its links point at https://github.com/naeemba/dashboard/pull/515
