---
id: 8ce03d00-b489-482b-aaa5-e46ea0bebdd3
title: Split session-requests.ts along worktree matching and read-only lines
column: Done
order: 396
priority: medium
parent: null
branch: split-session-requests-ts-along-worktree-ma
pullRequest: 478
createdAt: 2026-11-28T21:36:44.924Z
updatedAt: 2026-11-29T03:19:08.870Z
finishedAt: 2026-11-29T03:19:08.870Z
---

Whole-app review 2026-11-29.
Problem: session-requests.ts is 852 lines, about 596 of them code, against the 600-line max-lines limit (eslint.config.mjs:83, skipComments and skipBlankLines). One closure holds the worker ledger and notify, run's folder choice, worktree matching (ownWorktree, branchMerged, worksOn, askersOn, agentAtWorkIn, landed, conflicted, finish; around 463-576), the text doors (paneHead, paneLine, paneLines, report, status, list, workers; around 613-679), pool wiring, main-turn timers and the command switch (732-781). The --in resolution `path.resolve(directory, command.folder)` is written separately in `start` (~418) and `run` (~761).
What happens: the next change to any `pane` verb hits max-lines. conventions-rule-4 forbids an eslint-disable, so that feature PR has to do this split under time pressure along whatever seam is closest. Several cards here (worktree-busy predicate, notify livePane, unqueue) edit this file.
Root fix: (1) move the worktree matching to its own module taking the ledger reads as ports; it already has session-landed.test.ts and session-finish.test.ts. (2) Move the read-only text doors to a session-lines module. (3) Resolve --in once in the parsed request before `run` and `start` diverge.
Deleted: the second --in resolution.
Guard: the existing session tests pass unchanged; `pnpm lint` passes max-lines with room. Best landed before, or coordinated with, the worktree-busy predicate card, which puts its predicate in slot-panes.ts rather than here.
Files: src/main/workers/session-requests.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T02:46:05.864Z -->

Overlap before starting: PR #477 (card d63764bf, One project-folder check) edits src/main/workers/session-requests.ts too — run()'s project check (~359) and the command switch (~733-785), including the run case's --in line this card wants to move. The worktree-matching and text-door moves (~463-679) don't touch its hunks; the --in resolution and the switch do. Waiting on main: go on now (merge #477's changes in when it lands) or wait for #477.

<!-- comment 2026-11-29T03:03:32.278Z -->

Pull request #478 opened: Split session-requests.ts along worktree matching and read-only lines https://github.com/naeemba/dashboard/pull/478

<!-- comment 2026-11-29T03:18:49.893Z -->

Review loop: converged, ready to merge (ending floor-addressed). 1 round. 2 floor threads fixed in 9e0b5fb5 and 608c691f: three stale comments now name session-lines.ts and session-worktrees.ts, and a wide card-ids.test.ts comment is rewrapped. None rejected, nothing open. Main merged in as 914238dc: card-ids.test.ts conflicted and both sides were kept. CI passed on the head commit. Step 1 printed 'was ready', so the PR is marked ready again.

<!-- comment 2026-11-29T03:19:08.813Z -->

Pull request #478 merged: Split session-requests.ts along worktree matching and read-only lines https://github.com/naeemba/dashboard/pull/478
