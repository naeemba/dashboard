---
id: 40e9e4a6-2f66-42ce-bafd-33d5a351e4a9
title: Wait on CI without polling, and stop pr-loop's blocked run-cancel step
column: Done
order: 16.422885572139304
priority: high
parent: null
branch: wait-on-ci-without-polling-and-stop-pr-loop
pullRequest: 292
createdAt: 2026-11-15T23:35:20.206Z
updatedAt: 2026-11-16T00:06:46.322Z
finishedAt: 2026-11-16T00:06:46.322Z
---

From the 30-session retro (2026-11-16):
- 166 manual `gh pr view` / `gh pr checks` polls in a single new-crm manager session.
- `sleep N; gh pr checks` was blocked 6 times across the dashboard and new-crm, because foreground sleep is blocked.
- pr-loop's `gh run cancel` step was blocked by the auto-mode classifier as "Interfere With Workloads", and 5 sessions tried it.

Want:
- one documented way to wait: `gh pr checks <n> --watch` with run_in_background, or a small ci-wait script under Monitor. Name it in the pr-loop skill and in the landing prompt in src/main/ship/review.ts.
- Drop the `gh run cancel` step from pr-loop, since the draft flag already keeps CI from running, or get the user to allow it.

<!-- comment 2026-11-15T23:55:48.944Z -->

Scope from main-dashboard: change only this repo (the landing and review prompts in src/main/ship/review.ts, and any ci-wait script here). Do NOT edit the pr-loop skill: it lives in the user's dotfiles and serves other projects, and the user said to leave it alone. Put the proposed pr-loop change (drop gh run cancel; name the wait) in the PR description for the user. review.ts changed in #291 (autoMerge); merge origin/main first. Do not bump the version.

<!-- comment 2026-11-16T00:00:49.454Z -->

Pull request #292 opened: Wait on CI with one background watch in the review prompt https://github.com/naeemba/dashboard/pull/292

<!-- comment 2026-11-16T00:06:46.322Z -->

Pull request #292 merged: Wait on CI with one background watch in the review prompt https://github.com/naeemba/dashboard/pull/292
