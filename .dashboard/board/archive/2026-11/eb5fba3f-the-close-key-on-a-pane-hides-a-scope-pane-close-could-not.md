---
id: eb5fba3f-566c-46d3-ab17-59c2b573ed54
title: The close key on a pane hides a scope pane.close could not stop
column: Done
order: 237
priority: medium
parent: null
branch: the-close-key-on-a-pane-hides-a-scope-pane
pullRequest: 297
createdAt: 2026-11-09T12:52:40.233Z
updatedAt: 2026-11-16T09:53:08.439Z
finishedAt: 2026-11-16T09:53:08.439Z
---

pane:close in src/main/workers/worker-channels.ts:20-22 awaits pane.close and throws its answer away, so when systemctl --user stop fails, 'closed 2:3; <unit> was not stopped: ...' reaches neither the screen nor the log. A dev server the pane detached keeps its port; the next npm run dev fails with EADDRINUSE and nothing says why. From #255. Fix: log the unit not stopped as a warn, as shellIn in pane-actions.ts does, or show the answer. Issue: https://github.com/naeemba/dashboard/issues/259 Review: https://github.com/naeemba/dashboard/pull/257#discussion_r4512904937

<!-- comment 2026-11-16T09:30:51.210Z -->

From main-dashboard: the PR description says 'Closes #259' (GitHub issue #259). Run the checks, including pnpm typecheck and a Windows-safe test (path.join, or a win32 guard). Do not bump the version.

<!-- comment 2026-11-16T09:35:10.982Z -->

Pull request #297 opened: pane.close warns in the log when a pane's scope will not stop https://github.com/naeemba/dashboard/pull/297

<!-- comment 2026-11-16T09:45:23.811Z -->

Review loop on PR #297: converged, ready to merge. 1 round. Main merged in first (13ec6417, board card conflict resolved). Review found 2 findings (low: close.test.ts log assertion via toMatchObject; nit: close.ts comment wrap), both fixed in 6bfb20f7, no re-review after (floor). CI 5/5 passed on head 6bfb20f7.

<!-- comment 2026-11-16T09:53:08.413Z -->

Pull request #297 merged: pane.close warns in the log when a pane's scope will not stop https://github.com/naeemba/dashboard/pull/297
