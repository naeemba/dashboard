---
id: 2fc8d59f-ea9f-426d-a1a8-227a02f23e67
title: A worker or main turn that ends on an API error is resumed by the app
column: Done
order: 359
priority: urgent
parent: null
branch: a-worker-or-main-turn-that-ends-on-an-api-e
pullRequest: 433
createdAt: 2026-11-28T09:30:12.555Z
updatedAt: 2026-11-28T10:59:57.362Z
finishedAt: 2026-11-28T10:59:57.362Z
---

Night retro 2026-11-28, new-crm: at 08:38, 08:48 and 08:55 UTC turns ended on 'API Error: Connection dropped (ECONNRESET)' (two workers and new-crm's main) and nothing resumed them until the user typed 'try again'/'continue' at 09:03; about 50 session-minutes lost, #1314 sat with green CI. Nothing in src/ handles an API error ending a turn. Wanted: when a pane's or main's turn ends on a transient API error (connection dropped, overloaded, timeout; not a refusal or an auth error), the app sends 'continue' again after a backoff (for instance 1, 2, 5, 10 min), a bounded number of times, logs each try, and tells the project's main if it gives up. Find where turn ends are seen (Stop hooks, src/main/workers/stop-notices.ts, session-requests.ts) and decide where the rule lives; record the decision.

<!-- comment 2026-11-28T09:56:29.319Z -->

Near card 17f24de6 (Hung model requests time out and retry, branch hung-model-requests-time-out-and-retry-inst, no commits yet): same area, API failures, but different files. That card sets API_TIMEOUT_MS in src/main/command/pane-environment.ts and main's SDK env. This one adds a StopFailure hook in appSessionSettings (src/main/workers/dispatch.ts), a 'pane failed' verb (session-cli.ts), src/main/workers/turn-failures.ts and wiring in session-requests.ts. They fit together: a timed-out request whose retries run out ends the turn on server_error, and this card resumes it.

<!-- comment 2026-11-28T09:57:26.974Z -->

Pull request #433 opened: Resume a turn that ends on a transient API error https://github.com/naeemba/dashboard/pull/433

<!-- comment 2026-11-28T10:57:50.002Z -->

Review loop: converged, ready to merge. 3 rounds, floor-addressed at low; 10 findings addressed, 0 rejected; final check accepted all 4 last commits; no conflicts; CI green on the head commit. Last pass moved the app-turn check from resume into turnFailed (an app-turn failure no longer records a try) and added the workers-decision-14 bullet plus live-pane.ts in docs/panes/README.md. The card's ask and design are unchanged.

<!-- comment 2026-11-28T10:59:57.332Z -->

Pull request #433 merged: Resume a turn that ends on a transient API error https://github.com/naeemba/dashboard/pull/433
