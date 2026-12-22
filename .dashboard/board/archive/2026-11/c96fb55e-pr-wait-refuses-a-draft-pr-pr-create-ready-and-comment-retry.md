---
id: c96fb55e-24f8-460c-a97d-e3de492c0bf1
title: pr wait refuses a draft PR; pr create, ready and comment retry GitHub 5xx safely
column: Done
order: 16.572139303482587
priority: high
parent: null
branch: pr-wait-refuses-a-draft-pr-pr-create-ready
pullRequest: 380
createdAt: 2026-11-26T08:24:06.521Z
updatedAt: 2026-11-26T09:40:55.990Z
finishedAt: 2026-11-26T09:40:55.990Z
---

Retro 2026-11-26. (1) pr wait on a draft PR can wait forever: CI skips drafts, and pull-request-cli.ts never mentions drafts. It should refuse straight away, saying the PR is a draft. (2) Workers retry GitHub 502 and GraphQL errors by hand, and the retries are unsafe: 17 errors across 6 sessions; one gh pr create failed 5 times and then hit 'a pull request already exists'. Add pr create, pr ready and pr comment verbs to the dashboard command (src/main/command/pull-request-cli.ts) that retry 5xx with backoff and check state first (an existing PR for the branch, ready already). Point work-card and the review prompts at them instead of raw gh.

<!-- comment 2026-11-26T08:27:14.248Z -->

Overlap: card dbec2149 (Review workers run their set-up and wrap-up inside pr-loop, branch review-workers-run-their-set-up-and-wrap-up, no commits yet) moves the review worker's gh pr ready --undo, start/finish comments and CI wait into pr-loop or the review dispatch. This card points the review prompts at new pr ready / pr comment verbs. Both touch src/main/ship/review.ts (the review prompt, lines ~170-200) and the same draft/comment steps; this card also changes src/main/command/pull-request-cli.ts and src/main/skills/work-card-skill.ts. Waiting on main for go on / stop.

<!-- comment 2026-11-26T08:37:04.342Z -->

Pull request #380 opened: pr wait refuses a draft; pr create, ready and comment retry GitHub 5xx safely https://github.com/naeemba/dashboard/pull/380

<!-- comment 2026-11-26T09:18:12.295Z -->

Review loop converged in 3 rounds, ready to merge. Checks passed on d6cbc2a3. 9 findings fixed, 0 rejected, nothing left open, no conflict with main. Design change in round 1 (5b94bd38): pr wait no longer refuses a draft at once. This repository's ci.yml runs on drafts, so a draft is now refused only when no checks start on it within the minute pr wait already waits. The wait still never runs forever. Round 1 also made pr comment count comments before posting and look only at newer ones, and made pr create check the right branch. Round 2 (cd168c78): pr create refuses --repo without --head, and a lost comment count is reported as nothing posted. d6cbc2a3 merges main.

<!-- comment 2026-11-26T09:40:55.962Z -->

Pull request #380 merged: pr wait refuses a draft; pr create, ready and comment retry GitHub 5xx safely https://github.com/naeemba/dashboard/pull/380
