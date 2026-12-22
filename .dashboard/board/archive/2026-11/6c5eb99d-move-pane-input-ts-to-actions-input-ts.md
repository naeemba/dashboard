---
id: 6c5eb99d-70b1-4d52-b0cf-f1a92e3ba4b3
title: Move pane-input.ts to actions/input.ts
column: Done
order: 670
priority: low
parent: null
branch: move-pane-input-ts-to-actions-input-ts
pullRequest: 467
createdAt: 2026-11-28T21:37:24.495Z
updatedAt: 2026-11-29T01:43:46.795Z
finishedAt: 2026-11-29T01:43:46.795Z
---

Whole-app review 2026-11-29.
Problem: pane/pane-input.ts:1-27 holds isFilledText, isFilledTextOrNull, isSlot, isProcessId and projectInput, used by about twenty action files outside pane/: card (card-input.ts:3, ship), browser (tabs, view, claims, target), all seven session actions, project (open, close, focus), worktree (make, remove), processes (both), and workers/pane-pool, pane-queue-store and session-cli. Its header (lines 3-4) and docs/actions/README.md:223 say only the pane, card and browser actions share it.
What happens: a new noun's author does not look under pane/ for shared checks and writes a fresh isFilledText-style one, which is how the copied pane-id refusal happened. A pane-only tweak here silently changes what session and project actions accept.
Root fix: move the whole file to src/main/actions/input.ts (isProcessId too, since workers/session-cli.ts uses it), update every importer, the header comment and the README index line in the same change.
Deleted: pane/pane-input.ts.
Guard: typecheck covers the imports. Best landed before the pane-id input card, which then adds paneIdInput to the new file.
Files: src/main/actions/pane/pane-input.ts, src/main/actions/card/card-input.ts, docs/actions/README.md

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T01:25:56.436Z -->

Pull request #467 opened: Move the actions' shared input checks to actions/input.ts https://github.com/naeemba/dashboard/pull/467

<!-- comment 2026-11-29T01:41:55.036Z -->

Review loop: converged, ready to merge. 1 round (floor-addressed at low); 3 low/nit findings fixed, none rejected: the two remaining negated isFilledText copies (app/session.ts, ship/worktree-store.ts) now use !isFilledText and the input.test.ts guard catches the negated form; docs/errors/history.md points at actions/input.ts and a new docs/actions/history.md has its first entry; the input.ts header and the README line now name stored-file parsers. Commits 37782891, aae0fb42, 35af7961. CI green on the head commit, no conflicts.

<!-- comment 2026-11-29T01:43:46.733Z -->

Pull request #467 merged: Move the actions' shared input checks to actions/input.ts https://github.com/naeemba/dashboard/pull/467
