---
id: d4595cfd-6853-4c0f-9c9e-cb92c8835620
title: "Manager terminals 4: dispatch a pane into any project"
column: Done
order: 16.109452736318406
priority: high
parent: null
branch: work-board-card-d4595cfd-6853-4c0f-9c9e-cb9
pullRequest: 158
updatedAt: 2026-11-01T14:11:47.053Z
finishedAt: 2026-11-01T14:11:47.053Z
---

Part of the parent card 'Manager terminals: ask the dashboard about any project and dispatch work into it'. dashboard pane claim --project <name|aka> opens the project if it is closed and claims a pane on its page; run/release work on it as today; dashboard pane list --all lists panes across projects. The worker's report goes to the session that dispatched it (the manager's main session when it came from there).

<!-- comment 2026-11-01T14:11:47.053Z -->

PR #158 merged: dashboard pane claim --project <name|aka> opens the project if closed and claims a pane on its page; pane list --all lists panes across open projects; throwaway worktrees are released from the project they belong to.
