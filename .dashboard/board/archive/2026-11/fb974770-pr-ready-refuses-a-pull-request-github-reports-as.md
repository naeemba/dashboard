---
id: fb974770-b5ac-4ef9-9df6-7cc782d8f7b7
title: pr ready refuses a pull request GitHub reports as conflicting
column: Done
order: 414
priority: medium
parent: null
branch: pr-ready-refuses-a-pull-request-github-repo
pullRequest: 494
createdAt: 2026-11-29T20:47:57.630Z
updatedAt: 2026-11-30T11:25:25.362Z
finishedAt: 2026-11-30T11:25:25.362Z
---

Found in the 2.62.0 retro (2026-11-30). new-crm #1353: the review loop's check said MERGEABLE at 19:18, the worker waited 17 minutes on its gate, #1350 merged meanwhile, and at 19:36 it marked #1353 ready; pr wait then answered 'conflicts with main: docs/...'. The merge-from-main push was then refused by auto mode because the PR was already ready, and main had to approve it. Ask: pr ready checks mergeable at the moment it runs and refuses CONFLICTING with the files, so the merge happens while the PR is still a draft; the review prompt's mark-ready step says so too. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T10:03:43.522Z -->

Overlap: PR #492 (card 6d76d3b7, Workers use the app's browser) also edits src/main/ship/review.ts, removing the browser line near line 157 of reviewPrompt. This card changes that file's GitHub mark-ready steps (pullRequestSteps, lines 190-215), which are separate hunks, so a conflict is unlikely. This card's other files are src/main/command/pull-request-write-cli.ts, pull-request-cli.ts and pull-request-program.ts, and #492 touches none of them.

<!-- comment 2026-11-30T10:55:57.339Z -->

Pull request #494 opened: pr ready refuses a pull request GitHub reports as conflicting https://github.com/naeemba/dashboard/pull/494

<!-- comment 2026-11-30T11:23:53.323Z -->

Review loop on #494: converged, ready to merge. 2 rounds, ending floor-addressed. Round 1 fixed 2 findings (afaf6881: pr ready reads a draft again while GitHub's mergeability is UNKNOWN before marking it ready; help text rewrapped). Round 2 fixed 1 nit (ba2b8262: a test that pr ready never waits on mergeability for a pull request already marked ready). Final check accepted ba2b8262. No conflict with main, nothing blocked on a person, CI passed on the head commit. Step 1 printed 'was ready', so the PR was marked ready again after the loop.

<!-- comment 2026-11-30T11:25:25.329Z -->

Pull request #494 merged: pr ready refuses a pull request GitHub reports as conflicting https://github.com/naeemba/dashboard/pull/494
