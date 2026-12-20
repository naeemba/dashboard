---
id: 0e8ef796-013c-498c-ba63-f01d55e69fd8
title: docs:read refusal built from the roots it checks
column: Done
order: 374
priority: low
parent: null
branch: docs-read-refusal-built-from-the-roots-it-c
pullRequest: 451
createdAt: 2026-11-28T21:37:11.102Z
updatedAt: 2026-11-29T01:01:32.856Z
finishedAt: 2026-11-29T01:01:32.856Z
---

Whole-app review 2026-11-29.
Problem: readDoc (docs-list.ts:139-148) receives `roots` (MANAGER_DOC_ROOTS = [MANAGER_FOLDER, ~/.claude], drawer-ipc.ts:16) and docScope checks against them, but the refusal hard-codes '~/.dashboard or ~/.claude' and 'a markdown, YAML or JSON file', a second copy of the roots and of DOC_KINDS (shared/drawer/drawer.ts:35, not exported). errors-rule-1 forbids a second copy of the condition, including in a message.
What happens: add ~/Workspace/notes to MANAGER_DOC_ROOTS and docs there open, but a refused file still says 'Only ... under ~/.dashboard or ~/.claude', sending you to the wrong folders.
Root fix: build the manager `where` text from `roots`, with the home folder shown as ~. Export the kind names next to DOC_KINDS and build the 'markdown, YAML or JSON' part from them.
Deleted: the two hard-coded lists in the message.
Guard: a docs-list test that a refusal with a third root names it.
Files: src/main/drawer/docs-list.ts, src/main/drawer/drawer-ipc.ts, src/shared/drawer/drawer.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T23:07:02.344Z -->

Pull request #451 opened: Build the docs:read refusal from the roots and kinds it checks https://github.com/naeemba/dashboard/pull/451

<!-- comment 2026-11-29T01:00:59.213Z -->

Review loop: converged, ready to merge. 1 round (floor low): the one [low] finding (docs/drawer/README.md:113, say a project page's refusal names its own docs/ folder) was fixed in 588d0083 and the final check accepted it. Nothing rejected, nothing blocked on a person, no conflicts with main. CI passed on the head commit.

<!-- comment 2026-11-29T01:01:32.834Z -->

Pull request #451 merged: Build the docs:read refusal from the roots and kinds it checks https://github.com/naeemba/dashboard/pull/451
