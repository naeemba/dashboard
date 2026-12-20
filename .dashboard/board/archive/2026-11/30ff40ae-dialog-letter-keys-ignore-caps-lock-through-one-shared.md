---
id: 30ff40ae-1c7d-46cd-830c-88d1cb41aeb2
title: Dialog letter keys ignore Caps Lock through one shared helper
column: Done
order: 369
priority: medium
parent: null
branch: dialog-letter-keys-ignore-caps-lock-through
pullRequest: 448
createdAt: 2026-11-28T21:36:04.454Z
updatedAt: 2026-11-28T23:58:35.334Z
finishedAt: 2026-11-28T23:58:35.334Z
---

Whole-app review 2026-11-29.
Problem: dialog letters switch on event.key, lowercase only: worktree-view.ts:179 `case 'd':` (switch at 165), board-detail.ts:255 `case 'n':` and 259 `case 'c':` (switch at 237), and data-viewer.ts:107 passes event.key into dataKey, which matches 'a' (data-folds.ts:173). Only settings-view.ts:270-273 adds `case 'X':`, with a comment claiming 'Every other letter in this app reads event.code', which these dialogs do not. Window-level keys go through bindings matched on event.code, so they work with Caps Lock on.
What happens: with Caps Lock on, `d` in the worktree dialog removes nothing, `n` in a card's detail opens no subtask box, and `a` in the JSON viewer opens no folds. No message, while the same letters on the board behind the dialog work.
Root fix: one helper in src/renderer/keys/ that lowercases a single-character event.key (leaving named keys like 'Enter' alone). Switch on it in worktree-view, board-detail and settings-view, and pass it into dataKey from data-viewer.
Deleted: the doubled `case 'X':` and its untrue comment in settings-view.ts.
Guard: a test for the helper ('A' gives 'a', 'Enter' stays), and an uppercase 'A' case in the existing dataKey test.
Files: src/renderer/keys/, src/renderer/ship/worktree-view.ts, src/renderer/board/board-detail.ts, src/renderer/drawer/data-folds.ts, src/renderer/drawer/data-viewer.ts, src/renderer/settings/settings-view.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T22:12:43.231Z -->

Pull request #448 opened: Dialog letter keys work with Caps Lock on, through one caselessKey https://github.com/naeemba/dashboard/pull/448

<!-- comment 2026-11-28T23:57:08.279Z -->

Review loop: floor-addressed after 1 round. CI passed on the head commit. Ready to merge, with one low thread left open. Fixed in 0edff8fd and d94eaedf: the letter-keys guard now fails a new letter case added to a raw event.key switch that is already counted, and the keys-rule-1 entry in docs/keys/hard-rules.md records the Caps Lock failure and the guard. Main merged in as ff8f09f7, no textual conflicts. Rejected, still open: letter-keys.test.ts:39, the guard only knows the parameter names event/input, so (e) => e.key or const { key } = event go uncounted. Nothing in the renderer reads a key that way today; follow-up is to share readsKey from key-modifiers.test.ts. Locally, session-requests.test.ts could not load because Electron is not installed in the worktree.

<!-- comment 2026-11-28T23:58:35.309Z -->

Pull request #448 merged: Dialog letter keys work with Caps Lock on, through one caselessKey https://github.com/naeemba/dashboard/pull/448
