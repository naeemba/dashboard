---
id: 0ea525e4-c5c1-4006-9d0e-270ffe556655
title: Split editor hand-over answers into refused and failed
column: Done
order: 16.64676616915423
priority: high
parent: null
branch: split-editor-hand-over-answers-into-refused
pullRequest: 452
createdAt: 2026-11-28T21:35:31.014Z
updatedAt: 2026-11-29T01:02:16.428Z
finishedAt: 2026-11-29T01:02:16.428Z
---

Whole-app review 2026-11-29.
Problem: bridge.ts:84 is `Handover = { ok: boolean; message: string }`, while other refusing channels in bridge.ts (87, 103, 128, 345-368) answer `{ refused: string }`. handToEditor (nvim-remote.ts:224-236) puts refusals ('the manager has no nvim, so there is nowhere to open ...', 'nvim is not on your PATH ...') and real failures ('nvim would not open ...', 'nvim did not start', the prepare() `unready` result, the socket timeout) in the one `message`. chat-view.ts:601-606 sends it through `options.onError(answer.ok ? '' : answer.message)`, renderer.ts:588 through `showError('scrollback', ...)`, and file-link-open.ts:50-53 likewise. status-error.ts:28-31 says only a failure goes through show; a refusal goes through notice. readPdf (chat-view.ts:494) shows the usual `'refused' in answer` pattern.
What happens: on the manager's Claude screen, Ctrl+G is turned down because the manager has no nvim. That sentence is logged as an error line and, with the window in the background, raises a 'Dashboard' desktop banner as if something broke. A refused PDF on the same screen is a quiet notice.
Root fix: make Handover `{ ok: true } | { refused: string } | { failed: string }` (or throw for real failures, per errors-rule-2). Sort each early return in handToEditor: manager slot and no nvim on PATH become `refused`; unready, socket timeout and command errors become `failed`. In chat-view editPrompt, renderer.ts openScrollback and file-link-open, send `refused` through the notice path and only failures through showError/onError.
Deleted: the `{ ok, message }` type and the `answer.ok ? '' : answer.message` branches.
Guard: a test of handToEditor (or of a small classifying function it calls) that the manager slot and missing nvim answer `refused` and a timeout answers `failed`. The renderer side is checked by hand.
Files: src/shared/app/bridge.ts, src/main/nvim/nvim-remote.ts, src/renderer/chat/chat-view.ts, src/renderer/renderer.ts, src/renderer/nvim/file-link-open.ts, src/renderer/errors/status-error.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T23:59:51.091Z -->

Pull request #452 opened: Split the nvim hand-over answer into refused and failed https://github.com/naeemba/dashboard/pull/452

<!-- comment 2026-11-29T01:01:24.907Z -->

Review loop: converged, ready to merge. 1 round (floor-addressed at low): 3 low/nit fixes, all accepted by the final check, none rejected: the reason failures answer { failed } rather than throwing is written down against errors-rule-2; nvim-remote failure messages go through failureText; handover.ts added to the docs/nvim Files list. Commits 7f705189, 5fc4fc84, 36957129. No conflicts with main. CI green on the head commit. Nothing open.

<!-- comment 2026-11-29T01:02:16.399Z -->

Pull request #452 merged: Split the nvim hand-over answer into refused and failed https://github.com/naeemba/dashboard/pull/452
