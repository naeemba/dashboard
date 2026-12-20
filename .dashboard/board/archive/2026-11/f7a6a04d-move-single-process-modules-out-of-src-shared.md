---
id: f7a6a04d-1d91-4b12-9a47-21bb74f5fb2f
title: Move single-process modules out of src/shared
column: Done
order: 379
priority: low
parent: null
branch: move-single-process-modules-out-of-src-shar
pullRequest: 457
createdAt: 2026-11-28T21:37:37.922Z
updatedAt: 2026-11-29T01:10:07.770Z
finishedAt: 2026-11-29T01:10:07.770Z
---

Whole-app review 2026-11-29.
Problem: src/shared is for code both processes use (app-rule-2, docs/app/hard-rules.md:34). Ignoring tests: chat-rename.ts:9 is imported only by src/main/actions/session/rename.ts; scope-runner.ts:4 only by src/main/processes/scope.ts, scope-support.ts and src/main/panes/pane-shell.ts; browser-keys.ts:1 only by src/main/browser/browser-views.ts; card-delete.ts:12 only by src/renderer/board/board-view.ts; foot-choices.ts:1 only by src/renderer/chat/*; chat-context-levels.ts:1 only by src/renderer/chat/chat-context-view.ts (chat-transcript.ts names it only in a comment). No decision keeps them in shared; renderer decision modules already sit beside node tests (board-state.ts).
What happens: no runtime effect. Someone looking for main's rename refusal or the systemd-run constant looks in src/main and does not find it, and later edits are held to shared's import rules for nothing.
Root fix: move each with its .test.ts beside its only importer: chat-rename to src/main/actions/session, scope-runner to src/main/processes, browser-keys to src/main/browser, card-delete to src/renderer/board, foot-choices and chat-context-levels to src/renderer/chat. Update the docs naming them in the same change: docs/keys/README.md:30, docs/board/decisions.md:82, docs/chat/decisions.md:277, docs/chat/README.md, docs/board/README.md, docs/processes/README.md.
Deleted: the six shared paths.
Guard: typecheck and the lint import boundaries.
Files: src/shared/chat/chat-rename.ts, src/shared/processes/scope-runner.ts, src/shared/keys/browser-keys.ts, src/shared/board/card-delete.ts, src/shared/chat/foot-choices.ts, src/shared/chat/chat-context-levels.ts, docs/keys/README.md, docs/board/decisions.md, docs/board/README.md, docs/chat/decisions.md, docs/chat/README.md, docs/processes/README.md

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T00:28:16.598Z -->

Overlap check: shares files with open PRs, none on the same lines. #452 src/renderer/chat/chat-view.ts (its hunks at 37 and 600; this card edits the import at 19). #454 src/renderer/board/board-view.ts (hunks at 12 and 381; this card edits the import at 55) and docs/board/README.md (hunk at 484; this card edits 350). #444 docs/board/README.md (hunk at 371). #450 docs/processes/README.md (hunk at 106; this card edits 134). Expect clean merges.

<!-- comment 2026-11-29T00:35:39.207Z -->

Pull request #457 opened: Move single-process modules out of src/shared, and fail the next one https://github.com/naeemba/dashboard/pull/457

<!-- comment 2026-11-29T01:09:49.476Z -->

Review loop: converged, ready to merge. 1 round, 3 findings fixed (c202a399, 9a7aabc0, 6ee82b31): chat-rename.ts listed under docs/actions/README.md and dropped from the chat README's renderer list; shared-sides.test.ts reuses sourceFiles; a stale SHARED_TEST_HELPERS exemption now fails. 0 rejected, nothing open, no conflicts. CI green on the head commit. Step 1 printed: was ready.

<!-- comment 2026-11-29T01:10:07.713Z -->

Pull request #457 merged: Move single-process modules out of src/shared, and fail the next one https://github.com/naeemba/dashboard/pull/457
