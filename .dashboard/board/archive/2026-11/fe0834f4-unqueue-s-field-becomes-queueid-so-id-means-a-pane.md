---
id: fe0834f4-8142-4348-b759-78167cf4e32e
title: unqueue's field becomes queueId so 'id' means a pane
column: Done
order: 675
priority: low
parent: null
branch: unqueue-s-field-becomes-queueid-so-id-means
pullRequest: 481
createdAt: 2026-11-28T21:37:04.977Z
updatedAt: 2026-11-29T03:38:35.268Z
finishedAt: 2026-11-29T03:38:35.268Z
---

Whole-app review 2026-11-29.
Problem: SessionCommand's unqueue is `{ kind: 'unqueue'; id: string }` (session-cli.ts:22), carrying a queue id like `q7`. namesItsTarget (session-cli.ts:504-506) is `'id' in command || ...`, and askingSlot (session-requests.ts:149-152) runs `paneFromId(command.id).slot`, which is NaN for 'q7'.
What happens: run `pane unqueue q7` from a terminal outside every project and you get `q7 is not in a project open in Dashboard`, which reads as though q7 were a pane. The real reason is that an unqueue needs the page of the main that queued it.
Root fix: rename the field to `queueId` in SessionCommand, its parse (session-cli.ts:~407) and the switch case (session-requests.ts:744-746/754), so `'id' in command` means 'names a pane' everywhere and unqueue from outside a project falls through to the plain folder refusal. pane.unqueue's own action input can keep `id`.
Deleted: nothing beyond the rename.
Guard: a session-requests test that `unqueue q7` from outside every project gets the folder refusal, not the pane one.
Files: src/main/workers/session-cli.ts, src/main/workers/session-requests.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T03:20:26.995Z -->

Overlap check: PR #479 (Interpolate the default worker caps) also edits src/main/workers/session-cli.ts, but only SESSION_USAGE's text (~line 106-117); this card changes the SessionCommand type, the unqueue parse and namesItsTarget's reader in session-requests.ts. No shared lines expected.

<!-- comment 2026-11-29T03:23:20.727Z -->

Pull request #481 opened: Call unqueue's queue id queueId, so a command's id always names a pane https://github.com/naeemba/dashboard/pull/481

<!-- comment 2026-11-29T03:37:40.702Z -->

Review loop: converged, ready to merge. 1 round, floor-addressed. Fixed one nit in 344c4cc1: the pane_unqueue MCP parameter is now kebab-case queue-id, matching the other tool parameters, and the history.md line is updated. TypeScript fields stay queueId. Nothing rejected, nothing open, no conflicts. CI green on the head commit.

<!-- comment 2026-11-29T03:38:35.214Z -->

Pull request #481 merged: Call unqueue's queue id queueId, so a command's id always names a pane https://github.com/naeemba/dashboard/pull/481
