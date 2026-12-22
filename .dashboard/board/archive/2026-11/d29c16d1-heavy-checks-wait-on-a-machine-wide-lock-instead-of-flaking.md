---
id: d29c16d1-2b06-4fe8-8d18-9ffb9497ca34
title: Heavy checks wait on a machine-wide lock instead of flaking under load
column: Done
order: 16.582089552238806
priority: high
parent: null
branch: heavy-checks-wait-on-a-machine-wide-lock-in
pullRequest: 384
createdAt: 2026-11-26T08:24:39.822Z
updatedAt: 2026-11-26T09:55:04.297Z
finishedAt: 2026-11-26T09:55:04.297Z
---

Retro 2026-11-26: with several panes running at once, the load average reached 22-50 on 16 cores, and full test suites timed out and failed at random: one new-crm worker ran vitest 4 times; 'all 13 suites that failed pass alone'. Seen in 3 of 5 new-crm sessions and in pragma. Give the worker panes a machine-wide lock (flock on a file under ~/.cache/dashboard, or one the app holds) that full test, build and typecheck runs wait on, wired so a worker in any project uses it without a project change. The work-card and review prompts also tell the worker to rerun only the failed files, never the whole suite, to confirm a failure is load flake.

<!-- comment 2026-11-26T08:59:31.133Z -->

From main: PR #380 (open) changes src/main/skills/work-card-skill.ts to open PRs with pr create; #382 (merged) rewrote the review prompt in src/main/ship/review.ts. Keep your edits to those files small and merge origin/main in if #380 lands first.

<!-- comment 2026-11-26T09:17:00.715Z -->

Pull request #384 opened: Heavy checks wait on a machine-wide lock instead of flaking under load https://github.com/naeemba/dashboard/pull/384

<!-- comment 2026-11-26T09:46:30.550Z -->

Review loop: floor-addressed in 2 rounds, nothing left open. R1 fixed 5 findings in 6f4ade23 (a bare vitest on a terminal is watch mode, so it no longer holds every pane; pnpm/npm -w is the workspace flag, not watch; LONGEST_WAIT comment; sleep moved to its own module; ship and skills history lines). R2 fixed 1 low in 31cf0bd4 (vitest --run / --watch=false on a terminal now waits); the final check accepted it. Neither round changed the card's design. NOT ready to merge: after #380 landed, GitHub reports the PR CONFLICTING/dirty against main 97f7ec8c, but a local git merge-tree of origin/main and 31cf0bd4 merges cleanly, so pr wait could not name the files. CI did not run. Next: merge origin/main into the branch and push, which also makes GitHub recompute, then run pr wait 384 again.

<!-- comment 2026-11-26T09:53:59.177Z -->

Converged, ready to merge. Merged origin/main (#380) into the branch with no conflicts and pushed 340ccb84. pnpm check passed locally (4072 tests, typecheck, lint). CI: checks passed on 340ccb84. GitHub now reports the PR MERGEABLE. Review loop result unchanged: 2 rounds, all 6 findings fixed, nothing open.

<!-- comment 2026-11-26T09:55:04.268Z -->

Pull request #384 merged: Heavy checks wait on a machine-wide lock instead of flaking under load https://github.com/naeemba/dashboard/pull/384
