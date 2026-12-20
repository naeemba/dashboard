---
id: cfd56f18-3333-4044-9665-1e59cf369255
title: Workers popup shows the pane queue, with a withdraw key
column: Done
order: 339
priority: medium
parent: null
branch: workers-popup-shows-the-pane-queue-with-a-w
pullRequest: 414
createdAt: 2026-11-26T14:56:18.200Z
updatedAt: 2026-11-27T12:31:40.340Z
finishedAt: 2026-11-27T12:31:40.340Z
---

Second card of the pane pool (95a08d4a, #408, workers-decision-11). The popup lists queued entries under the running workers, in queue order with their position; a row key withdraws one through pane.unqueue (a new row in src/shared/keys/actions.ts, help.ts updated), and the settings screen gets a workers.cap row. Start after #408 merges.

<!-- comment 2026-11-27T11:40:02.108Z -->

Overlaps #411 (card 99b304cb, Split main.ts along its seams, in Review): it rewrites main.ts's sessionRequests({...}) block into sessionRequestPorts(...) in src/main/workers/session-request-ports.ts, including the poolPorts(...) line this card must change to tell the renderer of a queue change; both also edit docs/workers/README.md. main.ts sits at exactly 600 code lines on main, so this card's IPC doors (workers:queue, workers:unqueue) go in a new module either way. Plan: pool exposes its entries; session-requests answers queued rows per dispatcher slot; workers popup lists them under the running workers with their position; a new 'workers' scope row (claude-workers-withdraw, D) withdraws through pane.unqueue; settings screen gets a workers.cap row. No code written yet.

<!-- comment 2026-11-27T11:53:33.193Z -->

Pull request #414 opened: Workers popup shows the pane queue, with a withdraw key https://github.com/naeemba/dashboard/pull/414

<!-- comment 2026-11-27T12:23:08.499Z -->

Review loop finished: floor-addressed after 1 round. 3 low findings, all fixed (4888efc8, d0bf2a4a, eaab4c2e): raising workers.cap drains the pool at once; the popup heading names Enter or the withdraw key only when a row allows it; the withdraw-target check moved to worker-roster.ts with a test. The final check accepted all 3 and nothing is left open. Not ready to merge: since the loop's conflict check, the pull request has come to conflict with main (pr wait: 'conflicts with main', git could not name the files), so CI was not waited on. Merge origin/main into the branch, resolve, push, then wait for CI.

<!-- comment 2026-11-27T12:30:19.055Z -->

Merged origin/main (#411, #412) into the branch as 69befeed: no conflicts. pnpm check: typecheck and lint pass; one test failed only because node_modules was stale after #412's SDK bump, and passes after pnpm install. CI passed on 69befeed. Converged, ready to merge.

<!-- comment 2026-11-27T12:31:40.310Z -->

Pull request #414 merged: Workers popup shows the pane queue, with a withdraw key https://github.com/naeemba/dashboard/pull/414
