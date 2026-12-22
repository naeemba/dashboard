---
id: 2aab1be0-9bfd-44d0-990d-40a26b48d43e
title: pr land hands its conflicts to the branch's worker and lands again
column: Done
order: 16.587064676616915
priority: high
parent: null
branch: pr-land-hands-its-conflicts-to-the-branch-s
pullRequest: 385
createdAt: 2026-11-26T08:24:51.911Z
updatedAt: 2026-11-26T10:33:32.231Z
finishedAt: 2026-11-26T10:33:32.231Z
---

Retro 2026-11-26: after pr land existed, it was refused for merge conflicts 6 times in the dashboard main session (parallel PRs touching work-card-skill.ts, dispatch.ts, docs decisions ids). Each time main relayed the conflict to the worker by hand, about 10-15 minutes and a full CI run each. When pr land finds conflicts with its base, it sends /pr-conflicts <n> to the pane working that branch (or starts one on the card) and, once its new head is green, lands it, without a main turn. Also consider board ship warning when a card in Doing already changes the same files.

<!-- comment 2026-11-26T09:41:23.084Z -->

From main: #380 (merged) added pr create/ready/comment in src/main/command/pull-request-write-cli.ts and the shared retry in gh-answer.ts; reuse them. #383 (open, pane status) and #384 (open, heavy-run wait) are in flight; #384 touches work-card-skill.ts and review.ts.

<!-- comment 2026-11-26T09:45:23.493Z -->

Overlap check: #383 (pane status, open) also changes src/main/workers/session-cli.ts, src/main/workers/session-requests.ts and src/main/command/mcp-tools.ts, which this card needs for a new 'pane conflicted <branch> <pr> [--from <id>]' verb (the app sends /pr-conflicts to the agent on the branch). Rest of this card: src/main/command/pull-request-cli.ts and pull-request-program.ts, session-socket.ts, workers/dispatch.ts, docs/command. #384 does not touch these. Plan: additive changes only in the #383 files (a new SessionCommand kind, a usage line, a COMMAND_ONLY row, one function beside landed), so a conflict there is a small merge.

<!-- comment 2026-11-26T09:52:22.476Z -->

Pull request #385 opened: pr land hands its conflicts to the branch's worker and lands again https://github.com/naeemba/dashboard/pull/385

<!-- comment 2026-11-26T10:31:31.374Z -->

Review loop: converged, ready to merge. 2 rounds (floor-addressed), 3 fix commits (0f52f4e0, 57f582d7, 66edb18e), 0 rejected, final check accepted both last commits, nothing open, no conflict with main. CI passed on 66edb18e. Round 1 refined the design within scope: one 90-minute wait budget per land across all hand-offs (was an hour per hand-off), and the conflict is sent as the prompt 'Run /pr-conflicts <n>.' so the report ask is not appended to the slash command's arguments.

<!-- comment 2026-11-26T10:33:32.208Z -->

Pull request #385 merged: pr land hands its conflicts to the branch's worker and lands again https://github.com/naeemba/dashboard/pull/385
