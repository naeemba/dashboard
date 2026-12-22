---
id: d9ad1939-fe90-4fdb-bdfb-32259d864b8e
title: "work-card: report to main once the PR opens; a coverage-line file gets a test or a reason"
column: Done
order: 16.54726368159204
priority: high
parent: null
branch: work-card-report-to-main-once-the-pr-opens
pullRequest: 374
createdAt: 2026-11-25T11:37:03.572Z
updatedAt: 2026-11-25T12:26:18.371Z
finishedAt: 2026-11-25T12:26:18.371Z
---

Retro of 30 sessions. (1) All 3 recent work-card workers (#368/#369/#370) opened the PR, started pr wait in the background and promised to SendMessage main when CI finished; about a minute later the app starts the review pane, the wait is killed and the report never runs. The skill (src/main/skills/work-card-skill.ts) should say: after the PR opens, send main its number and stop, since the review pane waits on CI. (2) Workers opened PRs with files pnpm check listed on its coverage line (browser-program.ts 'no test runs it', shell-path.ts 2 of 14 branches, ssh-agent.ts 8 of 18 lines); the review loop then had to add the tests. The checks step should require each listed file to get a test or a one-line reason in the PR body (workflow-rule-2 made concrete).

<!-- comment 2026-11-25T11:43:58.710Z -->

Pull request #374 opened: work-card: report to main once the PR opens; a coverage-line file gets a test or a reason https://github.com/naeemba/dashboard/pull/374

<!-- comment 2026-11-25T12:16:18.162Z -->

Review loop: converged, ready to merge. 3 rounds, 7 findings addressed, 0 rejected, nothing open; CI passed on fdb7d8c9. Round 1 widened the design: a fifth prompt word, review-loop/no-review-loop from settings review.autoLoop. With autoLoop off no review starts, so the worker waits on CI itself before reporting instead of stopping when the PR opens.

<!-- comment 2026-11-25T12:26:18.351Z -->

Pull request #374 merged: work-card: report to main once the PR opens; a coverage-line file gets a test or a reason https://github.com/naeemba/dashboard/pull/374
