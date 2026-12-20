---
id: 4a4edc6b-0e3a-4a3f-8519-fa1c6065f067
title: After a restart, a cross-project worker's done notice goes to the wrong main
column: Done
order: 238
priority: medium
parent: null
branch: after-a-restart-a-cross-project-worker-s-do
pullRequest: 299
updatedAt: 2026-11-16T09:53:10.231Z
finishedAt: 2026-11-16T09:53:10.231Z
---

session-requests.ts tells dispatched.get(id)?.dispatcher ?? slot, and dispatched/dispatchers are only in memory. A worker that project A's main (or the manager) dispatched into project X with pane claim --project comes back after a restart in X, so its done notice goes to X's main, which never dispatched it, and A hears nothing. Fix: persist the dispatcher with the worker mark in session.json; the same record fixes which main starts at open (PR #186). Issue: https://github.com/naeemba/dashboard/issues/187 Review: https://github.com/naeemba/dashboard/pull/186#discussion_r4438204842

<!-- comment 2026-11-09T16:44:18.085Z -->

Tracks issue #187 (https://github.com/naeemba/dashboard/issues/187). session-requests.ts still falls back to the pane's own main on main as of ad100b60.

<!-- comment 2026-11-16T09:30:01.442Z -->

From main-dashboard: the PR description says 'Closes #187' (GitHub issue #187). Run the checks, including pnpm typecheck and a Windows-safe test (path.join, or a win32 guard). Do not bump the version.

<!-- comment 2026-11-16T09:36:37.772Z -->

Pull request #299 opened: Tell a restored worker's report to the main that dispatched it https://github.com/naeemba/dashboard/pull/299

<!-- comment 2026-11-16T09:49:09.277Z -->

Review loop: floor-addressed after 1 round, converged, ready to merge. Merged main in first (card-file conflict, 7250bf93). Round 1 found 2 low findings (no test for mainOf's fallback when the dispatcher's page is not open; workers-decision-2/3 wording), both fixed in fbe24a6f and c78865f0, not re-reviewed. CI: 5/5 checks passed on head c78865f0. Nothing blocked on a person.

<!-- comment 2026-11-16T09:53:10.213Z -->

Pull request #299 merged: Tell a restored worker's report to the main that dispatched it https://github.com/naeemba/dashboard/pull/299
