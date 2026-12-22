---
id: 90f1eb67-8b01-4ead-bc52-0fba6e6bcaf4
title: "Pane pool: a cap per project plus a total, and a CI wait gives its slot back"
column: Done
order: 16.601990049751244
priority: high
parent: null
branch: pane-pool-a-cap-per-project-plus-a-total-an
pullRequest: 419
createdAt: 2026-11-27T11:58:30.358Z
updatedAt: 2026-11-27T13:54:34.621Z
finishedAt: 2026-11-27T13:54:34.621Z
---

Follow-up to #408 (workers-decision-11). User decisions, 2026-11-27: the cap is per project, 4 by default, with a total across all projects of 8 by default (the 8-worker out-of-memory night is why the total stays). Both are settings: workers.cap becomes the per-project cap, plus workers.totalCap; the Settings screen rows (#414 added one for workers.cap) cover both.

A worker that is only waiting on CI gives its slot back. The app can tell, because the wait is its own command: while a worker's only running work is pr wait or pr land waiting on checks, it holds no slot and the next queued entry may start. When CI finishes, pr wait or pr land asks the pool for a slot before it returns, waiting at the head of the queue if none is free, so a resuming worker never takes the running count over either cap. Builds, tests, tsc and anything else keep their slot as today.

Engineering bar as for #408: the rules (per-project and total count, what holds a slot, the CI-wait release and re-acquire) in pane-pool.ts with tests; the acquire and release go through the pane actions (pane.start's pool), never counted in pr-wait code or elsewhere; the pr command calls an action to give back and reclaim. Docs: workers-decision-11 updated, workers and settings READMEs, the main session's prompt if a line changes.

<!-- comment 2026-11-27T11:59:52.857Z -->

Overlap check before starting: #414 (Workers popup queue, in Review) touches src/main/workers/pane-pool.ts, pane-pool-ports.ts(+test), src/main/actions/pane/queue.ts, src/renderer/settings/settings-rows.ts(+test), main.ts, docs/workers/README.md, docs/settings/README.md -- the same pool and settings-row files this card changes, and this card builds on its workers.cap row. Card 40fe0e2e (stalled worker, Doing, no PR) touches src/shared/settings/settings.ts(+test), pane-pool-ports.test.ts, session-requests.ts, docs/workers/decisions.md, docs/settings/README.md -- this card adds workers.totalCap to settings.ts and edits workers-decision-11. #412 (dispatch.ts, docs/workers) and #413 (pane-shells.ts) do not overlap in code. Waiting on main: go on now, or after #414 merges.

<!-- comment 2026-11-27T13:03:31.725Z -->

Pull request #419 opened: Pane pool: a cap per project plus a total, and a CI wait gives its slot back https://github.com/naeemba/dashboard/pull/419

<!-- comment 2026-11-27T13:32:45.161Z -->

Review loop on #419 finished floor-addressed after 2 rounds. Round 1 fixed 3 threads (262e0d78, 4afee10c). Round 2 fixed 3 threads (d13721ba, 0104bc0d, b1f9cf72); the final check rejected d13721ba and it was reverted in 9baeb74a. Not ready to merge: the PR now conflicts with main on src/main/main.ts and src/shared/settings/settings.ts (main moved during the loop), so CI did not run on the head commit. Still open: [low] ci-wait.ts:20, a pr wait killed in the same turn that starts a background test frees the slot for that whole test run (blocked on a person: state the ceiling correctly in holdsSlot and workers-decision-11, or reclaim on SIGTERM in pull-request-program.ts); [low] queue.ts:252, settle's lower-to-non-zero branch untested; [nit] session-cli.ts:84, a 151-char usage line. The PR is marked ready again.

<!-- comment 2026-11-27T13:53:41.000Z -->

Converged, ready to merge: CI passed on b21f20fe. Done on main's instructions: merged origin/main, keeping both sides in main.ts and settings.ts; then main moved twice more and merged clean each time. Fixed the blocked ci-wait.ts:20 thread in e77c8e50: each CI wait records the process id of the pr wait or pr land that asked, and the pool counts only waits whose process still runs (liveWaits in pane-pool.ts, with tests). A pr wait killed by any signal, SIGKILL included, stops freeing the slot. workers-decision-11 and the workers README are corrected. The process check is now one shared processAlive (src/main/app/process-alive.ts), also used by dead-host.ts. The pid check is one isProcessId. The settle lower-to-non-zero test was already in 0104bc0d, and settle stays as the backstop for a reused pid. The long usage line is rewrapped. pane ci now takes the pid: pane ci <id> wait|resume <pid>.

<!-- comment 2026-11-27T13:54:34.591Z -->

Pull request #419 merged: Pane pool: a cap per project plus a total, and a CI wait gives its slot back https://github.com/naeemba/dashboard/pull/419
