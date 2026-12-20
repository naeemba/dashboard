---
id: e812bc3e-1338-407b-bded-cc2181a5bf2c
title: One memoised login-shell PATH
column: Done
order: 382
priority: low
parent: null
branch: one-memoised-login-shell-path
pullRequest: 459
createdAt: 2026-11-28T21:37:51.302Z
updatedAt: 2026-11-29T01:36:20.302Z
finishedAt: 2026-11-29T01:36:20.302Z
---

Whole-app review 2026-11-29.
Problem: chat-sessions.ts:231 and 272 keep `let shellPath` with `shellPath ??= loginShellPath(host.environment.PATH ?? '')`; worktree-actions.ts:34-38 keeps its own `let shellPath` with `shellPath ??= loginShellPath(process.env.PATH ?? '')`. Two login shells per launch (about 0.75 s each) and two caches of one value, with different fallbacks (paneEnvironment's PATH versus process.env.PATH). The finding's nvim part does not hold: nvim-remote.ts:30-48 locates nvim through the user's chosen shell's command lookup, a different job; leave it alone.
What happens: if the login shell fails, a chat session and a worktree install fall back to different PATHs, so a tool found by one is missing for the other; and every launch pays for the shell twice.
Root fix: export one memoised `loginShellPathOnce()` from app/shell-path.ts (falling back to process.env.PATH) and call it from both places.
Deleted: both local caches.
Guard: a shell-path test that two calls run the shell once (inject the runner).
Files: src/main/app/shell-path.ts, src/main/chat/chat-sessions.ts, src/main/actions/worktree/worktree-actions.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T00:51:33.819Z -->

Pull request #459 opened: Read the login shell's PATH once for the whole app https://github.com/naeemba/dashboard/pull/459

<!-- comment 2026-11-29T01:20:50.556Z -->

Review loop converged, ready to merge. 1 round (floor low): one nit fixed in 1e44b571 (readOnce moved to app/read-once.ts with its own test, a docs/app README line, and a comment that a rejected read is shared). The final check accepted it. No conflict with main. CI green on the head commit. Nothing left open.

<!-- comment 2026-11-29T01:36:00.644Z -->

Follow-up 6fbd9b26: pull-request-program.ts reads its remote through readOnce now; a guard test fails any other let-Promise-or-undefined memo in src/main. Left alone, because each clears when it settles and so is a different job: shell-directory oneQuestionAtATime, screen-host-client reaching, review-loop-install checking. Fresh re-review: no findings. CI green. Ready to merge.

<!-- comment 2026-11-29T01:36:20.269Z -->

Pull request #459 merged: Read the login shell's PATH once for the whole app https://github.com/naeemba/dashboard/pull/459
