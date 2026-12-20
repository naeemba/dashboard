---
id: 0e262800-35e5-4542-9463-ea9d98360d39
title: One comment-blind callsOf for the call-pinning tests
column: Done
order: 383
priority: medium
parent: null
branch: one-comment-blind-callsof-for-the-call-pinn
pullRequest: 458
createdAt: 2026-11-28T21:36:24.926Z
updatedAt: 2026-11-29T01:36:51.462Z
finishedAt: 2026-11-29T01:36:51.462Z
---

Whole-app review 2026-11-29.
Problem: testing/source-files.ts:13-20 exports callsOf, which counts every occurrence in raw file text. bypasses.test.ts:2 (actions-rule-1) and pane-starts.test.ts:3 (workers-decision-11) import it. card-ids.test.ts:51-58 defines its own callsOf with the same signature that first runs a local withoutComments (line 17).
What happens: in bypasses.test.ts and pane-starts.test.ts, a comment in main.ts naming `dropPane(` or `dispatch.call` fails the test as if you had added a caller. Swap a real call for a comment naming it, and the count stays the same, so a bypass can hide behind a comment.
Root fix: move withoutComments into testing/source-files.ts and have the shared callsOf strip comments. Note its limit: it removes only whole-line `//` comments; a trailing comment on a code line still counts.
Deleted: card-ids.test.ts's local callsOf and withoutComments, replaced by imports.
Guard: run bypasses.test.ts and pane-starts.test.ts afterwards; lower any allowed count that drops because a comment had been counted, in the same change (lowering is allowed by actions-rule-1). Add a small test of callsOf that a comment line is not counted.
Files: src/main/testing/source-files.ts, src/main/actions/card-ids.test.ts, src/main/actions/bypasses.test.ts, src/main/workers/pane-starts.test.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T23:57:26.498Z -->

Also from #448: letter-keys.test.ts and key-modifiers.test.ts each recognise a key read by the names event/input only, so (e) => e.key or a destructured key goes uncounted. Share one readsKey with the shared call counter so every source-scan guard reads code the same way.

<!-- comment 2026-11-29T00:39:31.876Z -->

Pull request #458 opened: Source scans read code through one comment-blind codeOf; key tests share readsKey https://github.com/naeemba/dashboard/pull/458

<!-- comment 2026-11-29T01:36:19.570Z -->

Review loop: floor-addressed after 1 round. It fixed both threads (destructured-key letter probe in letter-keys.test.ts; import order in screen-key-routing.test.ts) in 74f9e346 and be5497bd, and the final check accepted both. CI then failed on the merge with main: main's new shared-sides.test.ts read src raw and tripped this PR's codeOf guard. I merged main and routed it through codeOf. pnpm check passes and CI is green on the head commit. Converged, ready to merge. Step 1 printed: was ready.

<!-- comment 2026-11-29T01:36:51.433Z -->

Pull request #458 merged: Source scans read code through one comment-blind codeOf; key tests share readsKey https://github.com/naeemba/dashboard/pull/458
