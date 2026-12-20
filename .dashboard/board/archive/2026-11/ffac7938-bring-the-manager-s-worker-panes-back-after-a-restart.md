---
id: ffac7938-8f71-4205-b6c8-3d52cd5fd6cd
title: Bring the manager's worker panes back after a restart
column: Done
order: 240
priority: medium
parent: null
branch: bring-the-manager-s-worker-panes-back-after
pullRequest: 301
updatedAt: 2026-11-16T10:29:09.922Z
finishedAt: 2026-11-16T10:29:09.922Z
---

Follow-up from #155 (manager terminals). The manager's worker panes (manager-terminal-<n>) do not come back after the app restarts: session-store keys saved pages by project path, and the manager is not in that list. Project pages already restore their panes and resume their Claude sessions; the manager's should too.

<!-- comment 2026-11-16T09:36:56.580Z -->

From #299 (#187): after a restart, the workers popup lists a restored worker under nobody, though session.json keeps its dispatcher (dispatcherOf in session-requests.ts). Fix that here too, since this card restores the workers. Builds on #299; start after it merges.

<!-- comment 2026-11-16T09:52:50.572Z -->

#299 is merged. Do not bump the version. Run typecheck, lint and test; tests are Windows-safe.

<!-- comment 2026-11-16T10:02:46.659Z -->

PR #301: manager workers' conversations saved under session.json's manager list and resumed by the manager's folder; workers popup lists restored workers under their saved dispatcher. Checks pass; restart path not hand-checked.

<!-- comment 2026-11-16T10:03:07.792Z -->

Pull request #301 opened: Bring the manager's worker panes back after a restart https://github.com/naeemba/dashboard/pull/301

<!-- comment 2026-11-16T10:17:40.147Z -->

Review loop converged in 2 rounds, ready to merge. Merged main in to resolve a board-card conflict (cabeb0cf); round 1 posted 2 findings, both fixed in c59326b3; round 2 re-review left 0 open threads. CI: 5/5 checks pass on head c59326b3.

<!-- comment 2026-11-16T10:29:09.892Z -->

Pull request #301 merged: Bring the manager's worker panes back after a restart https://github.com/naeemba/dashboard/pull/301
