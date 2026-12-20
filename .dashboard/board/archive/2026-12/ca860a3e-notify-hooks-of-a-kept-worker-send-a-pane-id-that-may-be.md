---
id: ca860a3e-9e9c-4447-be58-4df18b35c367
title: Notify hooks of a kept worker send a pane id that may be another project's after a restart (#435)
column: Done
order: 532
priority: medium
parent: null
branch: notify-hooks-of-a-kept-worker-send-a-pane-i
createdAt: 2026-12-09T11:47:25.081Z
updatedAt: 2026-12-09T14:30:28.887Z
finishedAt: 2026-12-09T14:30:28.887Z
---

GitHub issue #435 (gh issue view 435 for the full text). Check main first: if already fixed, comment on the issue and say so.

`workerSettings(id, userData)` in src/main/workers/dispatch.ts writes the spawn-time pane id into the worker's notify hooks (done, running, blocked). A shell kept through a restart that moved its project keeps that id: close project A and restart, B's kept worker still sends `notify 2:1`, which is now C's pane, so C's pane is marked done and C's main gets B's worker's report, while B's pane never turns green.

Fix as the issue says: pass `--project "$DASHBOARD_PANE_PROJECT"` in those hooks and map the id with `livePane` before `notOpen`, the way `failed` does; the older-app retry (`olderNotifyArguments`, `readsHookInput` expecting 4 arguments) accepts both argument shapes while kept shells from before the change exist. Tests. The PR says "Closes #435".

<!-- comment 2026-12-09T14:30:03.195Z -->

Already fixed on main by PR #455 (merged 2026-11-29): liveOwnPane (src/main/workers/own-pane.ts) maps notify's id with livePane using request.paneProject, which session-socket.ts sends from DASHBOARD_PANE_PROJECT on every request. The hook arguments were not changed, so the older-app retry needs nothing. Tested in own-pane.test.ts. Commented on #435 and closed it. No code change and no pull request from this card.
