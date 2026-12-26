---
id: 023a55a4-0da2-40bb-ab2d-0369737d2332
title: The guide on workers tells the manager to name the project of a start
column: Backlog
order: 92
priority: low
parent: null
createdAt: 2026-12-26T14:05:01.287Z
updatedAt: 2026-12-26T14:05:01.288Z
---

**[low]** [out-of-scope] The WORKERS guide in src/main/agents/instructions/guides.ts gives main and the manager the same `pane start --card <id>` and `pane start --worktree`, without `--project <name>`.

What it costs: a manager on an agent in the sandbox runs the command as written, and is refused, as the card is not on the manager's own board.

Fix: make the guide a function of its reader, as the sandbox guide is, and give the manager's lines `--project <name>`.

Issue: https://github.com/naeemba/dashboard/issues/813
Review: https://github.com/naeemba/dashboard/pull/812#discussion_r5060808429
