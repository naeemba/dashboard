---
id: 9bd7cff0-5987-448c-bebe-8599d27814e6
title: One worktree-busy predicate for pane run and ship, comparing real paths
column: Done
order: 370
priority: urgent
parent: null
branch: one-worktree-busy-predicate-for-pane-run-an
pullRequest: 447
createdAt: 2026-11-28T21:34:38.300Z
updatedAt: 2026-11-28T23:59:10.078Z
finishedAt: 2026-11-28T23:59:10.078Z
---

Whole-app review 2026-11-29.
This merges two findings with one root cause: the rule 'no second agent in one checkout' is spelled several ways.
(1) Ship checks only the recorded pane. `pane run --card` refuses twice: on `found.working`, which is `agentRunsIn(slot, entry.pane)` (session-request-ports.ts:96-100, session-requests.ts:370-375), and on `agentAtWorkIn`, which scans every open pane in the worktree (session-requests.ts:394-397, 477-483). `--in` uses only the scan. `board ship` of an already-shipped card checks only `ports.agentRunsIn(slot, existing.pane)` (ship-flow.ts:102-105), then attachPane starts a new agent (ship-flow.ts:122). slot-panes.ts:82-89 itself warns that two copies of this check drift.
(2) Paths are compared two ways. checkRunFolder returns a real path built from git (run-folder.ts:40-46). agentAtWorkIn compares it with the raw `ports.directoryOf(each)` (session-requests.ts:479-483), the folder as opened. In the same file hold() (814-821) and projectOfFolder (137-144) run realPath on both sides.
What happens: (a) a worker started with `pane run 2:3 --in ~/code/api.worktrees/fix-login` is still at work and the card's recorded pane has exited. You press ship on fix-login's card, and a second agent starts in the same checkout; the two overwrite each other's edits. (b) With ~/code a symlink to /mnt/data/code, a worker in ~/code/api.worktrees/x is not seen as inside /mnt/data/code/api.worktrees/x, so a second `pane run --in` there goes ahead.
Root fix: export one predicate from slot-panes.ts (or a small module beside it): is an agent at work in this worktree, meaning the recorded pane or any open pane standing in the worktree but not in a worktree nested inside it, comparing `ports.realPath` of both sides (and running worktreeWithin on the real path). Call it from ship-flow.ts:103 and from both the --card and --in branches of session-requests.ts `run`.
Deleted: the inline agentAtWorkIn scan in session-requests.ts. Remove `working` from SessionPorts.cardWorktree only after a test shows the shared predicate catches the recorded pane through directoryOf. Leave review-flow.ts:287 agentWorksIn alone: it asks a different question.
Guard: a test for the predicate with a pane started by --in and an exited recorded pane (must refuse), a nested worktree (must not), and a symlinked spelling versus the real path (must refuse). Add a ship-flow test that ship refuses when another pane is at work in the worktree.
Files: src/main/panes/slot-panes.ts, src/main/ship/ship-flow.ts, src/main/workers/session-requests.ts, src/main/workers/session-request-ports.ts, src/main/workers/run-folder.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T22:11:43.357Z -->

PR #447. Follow-up not done here: review-flow.ts:407 (a review's start) still refuses only on the recorded pane's agentWorksIn, so a manual review can start beside a --in worker in the worktree. Using agentAtWorkIn there needs the card's own pane excepted (its finished agent stays in it).

<!-- comment 2026-11-28T22:12:05.639Z -->

Pull request #447 opened: One worktree-busy predicate for pane run and ship, comparing real paths https://github.com/naeemba/dashboard/pull/447

<!-- comment 2026-11-28T23:58:49.882Z -->

Review loop: floor-addressed after 2 rounds, converged, ready to merge. Round 1 fixed 4 threads (8303ed36); round 2 fixed 1 nit pinning the review-flow bySweep guard in its test (5f899650). Final check accepted; no conflicts with main; nothing blocked on a person; CI passed on the head commit.

<!-- comment 2026-11-28T23:59:10.041Z -->

Pull request #447 merged: One worktree-busy predicate for pane run and ship, comparing real paths https://github.com/naeemba/dashboard/pull/447
