---
id: 0d8bd6b9-23e1-492b-93a7-23d1c448c255
title: Route command-run-in-panes (Ctrl+Enter) to the command screen
column: Done
order: 367
priority: urgent
parent: null
branch: route-command-run-in-panes-ctrl-enter-to-th
pullRequest: 445
createdAt: 2026-11-28T21:34:32.129Z
updatedAt: 2026-11-28T23:35:12.497Z
finishedAt: 2026-11-28T23:35:12.497Z
---

Whole-app review 2026-11-29.
Problem: actions.ts:617-621 defines `command-run-in-panes` (scope 'command', Cmd/Ctrl+Enter). renderer.ts apply() sends only `command-select`, `command-open` and `command-cancel` to `page.command?.runAction` (renderer.ts:710-712). The fourth kind falls to the default at renderer.ts:725, which picks page.manager or page.board. On the command screen that is page.board, whose runAction has no case for it. The handler at command-view.ts:314 (`if (action.kind === 'command-run-in-panes') return void runInPanes();`) can never run. The view's own listener (command-view.ts:289) handles only Space. The key has been broken since it landed in 3fc00e67.
What happens: you type `npm audit` on the manager's command screen and press Ctrl+Enter, the key the hint at command-view.ts:109 offers as 'runs it in a pane'. Nothing runs and nothing tells you why.
Root fix: add `case 'command-run-in-panes':` to the command group at renderer.ts:710-712.
Deleted: nothing.
Guard: there is no DOM test environment, so check by hand in the app. Optionally make the `default` branch exhaustive with a `never` check over the scoped kinds, so the next 'command' kind fails typecheck when it is not routed. Docs: docs/manager README already promises this; no doc change needed.
Files: src/renderer/renderer.ts, src/renderer/manager/command-view.ts, src/shared/keys/actions.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T21:59:29.468Z -->

Pull request #445 opened: Route Ctrl+Enter to the command screen https://github.com/naeemba/dashboard/pull/445

<!-- comment 2026-11-28T23:34:51.913Z -->

Review loop: converged, ready to merge. 1 round (floor-addressed): 3 low/nit threads, all fixed (test regex now catches if-style hand routes, keys README Files + Ctrl+Enter scenario, ManagerMode type moved into modes.ts). Commits 31c5137e, 278c7fad, 55960ec5; final check accepted all 3. No conflicts. CI green on the head commit. Nothing open.

<!-- comment 2026-11-28T23:35:12.473Z -->

Pull request #445 merged: Route Ctrl+Enter to the command screen https://github.com/naeemba/dashboard/pull/445
