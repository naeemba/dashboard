---
id: 108664bd-d661-4788-9ddc-49f53ef0ebdb
title: "[Bug] Closing a worker's pane leaves programs it started running"
column: Ship
order: 1
priority: high
milestone: v3
parent: null
branch: bug-closing-a-worker-s-pane-leaves-programs
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T08:57:29.887Z
updatedAt: 2026-12-31T08:58:00.152Z
---

- What happens: `pane release` closed a pane whose agent had been killed for memory. A script that agent had started ignored a normal kill, stayed in the pane's scope, and went on starting test runs beside the replacement worker. Nothing said it was left.
- What should happen: a release ends everything left in the pane's scope, or names what it could not end.
- How to see it (from the report, not yet reproduced): in a worker pane, have the agent start a detached script that ignores SIGTERM, end the agent, run `pane release`, then look for the script in the pane's `agent-*` scope.
- Where: `src/main/actions/pane/close.ts` (`paneClose`, which `pane release` goes through).
- Likely cause, from reading the code: `scopeOf` in `src/main/core.ts` looks only in `panes.scopeUnits`, the scopes of pane shells. A worker on a screen has its own scope, held by the screen host, and `docs/processes/README.md` says "A worker screen's scope is not stopped by the app: it ends with its CLI". A script that outlives the CLI keeps that scope alive.
- Check too: `stopScope` in `src/main/processes/launch-scopes.ts` stops with `--no-block`, so a process that ignores SIGTERM can live up to systemd's 90 seconds more while the release already answered `closed`. Project close reads the same shell-only list (`panes.scopesIn`).
- Came back from: 60ea7910 (#255), which stopped a pane's scope on close and release.
- Not included: the memory notice mentioning /tmp.
- Found in: feedback 0782972d, 2026-12-29.
