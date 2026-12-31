---
id: 108664bd-d661-4788-9ddc-49f53ef0ebdb
title: "[Bug] Closing a worker's pane leaves programs it started running"
column: Done
order: 847
priority: high
milestone: v3
parent: null
branch: bug-closing-a-worker-s-pane-leaves-programs
pullRequest: 869
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T08:57:29.887Z
updatedAt: 2026-12-31T09:49:03.628Z
finishedAt: 2026-12-31T09:49:03.628Z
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

<!-- comment 2026-12-31T09:07:29.341Z -->

Fixed in eec57eefb, pull request https://github.com/naeemba/dashboard/pull/869 (needs a human review: it changes which processes are killed on close).

Cause, as the card suspected: (1) a worker screen's CLI runs in its own systemd scope, but the app recorded only the pane shell's, so a release never touched it; (2) the stop was only queued, so release answered closed while a script ignoring SIGTERM ran up to 90 seconds more.

Now: each pane keeps the scope of every screen session it ran, also after the session dies. pane release, the close key and project close stop them all, wait for it, and name any not stopped. Every scope starts with TimeoutStopSec=5, jobs and mains too.

Checked: pnpm check passes; a test with a real scope ignoring SIGTERM was still stopping before the fix and is gone after. Not tried by hand in the running app, which needs a rebuild and restart first.

Still open: if a worker's CLI dies and the app restarts before the release, its scope is no longer known and the leftovers survive (open question in docs/processes/README.md, no card yet). Workers started before the update keep the 90-second limit: release says after 10 seconds that the scope was not stopped, and systemd kills it later.

<!-- comment 2026-12-31T09:07:32.956Z -->

Ship passed: PR #869 is open: closing or releasing a pane, or closing a project, now ends everything the workers left running and names any scope it could not stop. pnpm check passes; not tried in the running app, and the PR needs a human review.

<!-- comment 2026-12-31T09:07:52.706Z -->

Pull request #869 opened: [Fix] End everything a worker left running when its pane closes https://github.com/naeemba/dashboard/pull/869

<!-- comment 2026-12-31T09:47:22.328Z -->

Review loop on #869: converged, ready to merge. 2 rounds (ended floor-addressed): 5 findings fixed, 1 rejected as out of scope (removing a worktree leaves its screen's programs running, issue #870). CI passed on the head commit a16f12d32. Not tried by hand in the running app; still needs a human review.

<!-- comment 2026-12-31T09:49:03.628Z -->

Pull request #869 merged: [Fix] End everything a worker left running when its pane closes https://github.com/naeemba/dashboard/pull/869
