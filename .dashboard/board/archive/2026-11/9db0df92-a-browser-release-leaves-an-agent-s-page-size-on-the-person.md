---
id: 9db0df92-a182-4795-b13f-2e7d0d938179
title: A browser release leaves an agent's page size on the person's tab
column: Done
order: 295
priority: medium
parent: null
branch: a-browser-release-leaves-an-agent-s-page-si
pullRequest: 362
createdAt: 2026-11-24T19:01:40.636Z
updatedAt: 2026-11-24T20:23:43.075Z
finishedAt: 2026-11-24T20:23:43.075Z
---

GitHub issue #361 (review follow-ups from #360); the PR says Closes #361. (1) medium: browserRelease in src/main/actions/browser/claims.ts and letGo in src/main/actions/browser/browser-actions.ts hand a tab back but keep the Emulation.setDeviceMetricsOverride an agent's browser resize set, so the person gets the tab drawn 390 wide. A release, and a pane let go, clear a size an agent set (emulate(tab, null)), with a test. (2) low: the hand-written browser_ tool names in src/main/skills/work-card-skill.ts:84-88, src/main/ship/review.ts:170 and src/main/workers/dispatch.ts:96 are not checked against DASHBOARD_TOOLS; #360 added that check for the browser skill and the server instructions (dashboard-browser-skill.test.ts): extend the same check to these three texts.

<!-- comment 2026-11-24T20:01:36.069Z -->

Overlap: card d53ad8b4 (Ship and review on a GitLab project, branch ship-and-review-on-a-gitlab-project-work-ca, no commits yet) will edit src/main/skills/work-card-skill.ts (the gh pr create ending) and src/main/ship/review.ts (/pr-loop -> /mr-loop), two of the three texts part (2) of this card checks. Part (2) only adds a test that reads their browser_/dashboard tool names (all currently valid: board_show, board_comment, browser_screenshot, browser_eval, pane_claim, board_ship), so it edits neither file; part (1) touches src/main/actions/browser/claims.ts and browser-actions.ts only.

<!-- comment 2026-11-24T20:07:46.007Z -->

Pull request #362 opened: A browser release clears the page size an agent set https://github.com/naeemba/dashboard/pull/362

<!-- comment 2026-11-24T20:22:19.102Z -->

PR #362 review loop converged in 2 rounds, ready to merge. Round 1 fix (8af4efcd): a tab is marked sized before its resize is sent, so a resize that times out is still cleared on release; tests added. Re-review left no open threads. No conflict with main. CI passed on 8af4efcd.

<!-- comment 2026-11-24T20:23:43.047Z -->

Pull request #362 merged: A browser release clears the page size an agent set https://github.com/naeemba/dashboard/pull/362
