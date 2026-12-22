---
id: f862d08d-58b7-4705-9e76-eddbde3dbed8
title: The command keeps working against the running app after a rebuild
column: Done
order: 16.611940298507463
priority: high
parent: null
branch: the-command-keeps-working-against-the-runni
pullRequest: 426
createdAt: 2026-11-27T21:54:20.667Z
updatedAt: 2026-11-28T02:51:31.243Z
finishedAt: 2026-11-28T02:51:31.243Z
---

Retro 2026-11-28: 'this command is vX and the running Dashboard is vY — restart the app' appeared 16 times; the last land of a session could not release its pane until the app restarted. DASHBOARD_COMMAND and DASHBOARD_BOARD point into the installed build, which a rebuild replaces under the running app. Wanted: sessions the running app starts keep running the command files of that app's own version (for instance the app copies its command entry files to a per-version folder at launch and points the env vars there), so a rebuild changes nothing until the restart. Keep the version-mismatch refusal for whatever still mismatches. Design first: read how the env vars are set and the version check, and record the decision.

<!-- comment 2026-11-27T23:32:26.268Z -->

Pull request #426 opened: Panes keep running the app's own commands after a rebuild https://github.com/naeemba/dashboard/pull/426

<!-- comment 2026-11-28T02:50:22.561Z -->

Review loop: converged, ready to merge. 1 round, floor-addressed: 2 nits fixed (shared commonjs package.json helper; workers-decision-4 reworded to match command-decision-12) in c89821f4, f21eabea; final check accepted both. No conflicts, nothing open, CI green on the head commit.

<!-- comment 2026-11-28T02:51:31.212Z -->

Pull request #426 merged: Panes keep running the app's own commands after a rebuild https://github.com/naeemba/dashboard/pull/426
