---
id: a33e4ff4-1496-40d7-908c-c199848c0905
title: project.close stops scopes through stopOrWarn
column: Done
order: 373
priority: medium
parent: null
branch: project-close-stops-scopes-through-stoporwa
pullRequest: 450
createdAt: 2026-11-28T21:36:18.349Z
updatedAt: 2026-11-29T00:46:33.958Z
finishedAt: 2026-11-29T00:46:33.958Z
---

Whole-app review 2026-11-29.
Problem: pane/close.ts:39-50 exports stopOrWarn (try stopScope; on failure notStoppedText plus a warn log with kind 'pane'; return the message). pane.close (31), pane.restart (restart.ts:31), pane.reap (reap.ts:52) and main.ts:196 use it. project/close.ts:62-64 imports only notStoppedText and rebuilds the rest inline with Promise.allSettled and its own warn log with kind 'project'. pane/close.ts:29-30 names 'a project closed' as a place this is shared.
What happens: a change to how a scope that will not stop is handled (a retry, a kill -9 fallback, a new log shape) goes into stopOrWarn and reaches every pane door but not closing a project. Close a project with a dev server that will not stop and you get the old behaviour; close that pane and you get the new one.
Root fix: widen stopOrWarn's `where` to `Pick<LogDraft, 'kind' | 'project' | 'context'>` with kind defaulting to 'pane' (spread `where` after `kind: 'pane'`). In project.close: `const notStopped = (await Promise.all(units.map((unit) => stopOrWarn(ports, unit, 'project.close', { kind: 'project', context: { slot } })))).filter((message) => message !== null)`. stopOrWarn never throws, so Promise.all is equivalent to allSettled here.
Deleted: the inline allSettled loop and its log call in project/close.ts. Update stopOrWarn's comment, which lists only pane doors.
Guard: the existing project.close test of a failed stop still sees the same answer text; add one assert that the warn log has kind 'project'.
Files: src/main/actions/project/close.ts, src/main/actions/pane/close.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T22:58:29.937Z -->

Pull request #450 opened: Stop a closed project's scopes through stopOrWarn https://github.com/naeemba/dashboard/pull/450

<!-- comment 2026-11-29T00:45:14.587Z -->

Review loop: converged, ready to merge. 1 round, floor-addressed at low. 2 low findings fixed (3832c57d, f09734d6): the close.test.ts stopScope call-count guard now also catches calls by reference and optional calls, or the docs claim is narrowed; the 'every scope stop goes through here' comment and test title are narrowed to pane scopes, since main-session stops in launch-scopes.ts skip stopOrWarn. Nothing open. CI green on head.

<!-- comment 2026-11-29T00:46:33.932Z -->

Pull request #450 merged: Stop a closed project's scopes through stopOrWarn https://github.com/naeemba/dashboard/pull/450
