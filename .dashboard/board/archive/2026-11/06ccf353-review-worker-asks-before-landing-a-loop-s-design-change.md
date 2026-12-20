---
id: 06ccf353-e4c5-4b14-9353-1db898fd0f31
title: Review worker asks before landing a loop's design change when merging is on
column: Done
order: 299
priority: low
parent: null
branch: review-worker-asks-before-landing-a-loop-s
pullRequest: 368
createdAt: 2026-11-19T11:14:57.760Z
updatedAt: 2026-11-24T21:21:43.109Z
finishedAt: 2026-11-24T21:21:43.109Z
---

When merging is on (autoMerge, ship-decision-1), reviewPrompt's land steps (src/main/ship/review.ts:144-156) run pr land once the loop has converged, and nothing checks whether a round changed what the card asked for. A #329-style swap of the card's rule then merges with nobody asked, the outcome #338 prevents only where main lands. Fix: stop before pr land on such a change and report it to main. Issue: https://github.com/naeemba/dashboard/issues/339 Review: https://github.com/naeemba/dashboard/pull/338#discussion_r4627908449

<!-- comment 2026-11-24T19:59:33.305Z -->

This card is GitHub issue #339; the PR says Closes #339.

<!-- comment 2026-11-24T21:06:39.542Z -->

Pull request #368 opened: Review pane asks before landing a loop's design change when merging is on https://github.com/naeemba/dashboard/pull/368

<!-- comment 2026-11-24T21:20:22.928Z -->

Review loop on #368 converged in 2 rounds, ready to merge. Round 1 posted 2 findings, and fix commit 5431f058 addressed both: the review pane now reads the card (board show) before it judges a round, and step 4 on both forges says to name a design change on the card and to main. Round 2's re-review was clean. There was no conflict with main, and nothing is open or waiting on a person. CI passed on 5431f058. No round changed what the card asked for or its design.

<!-- comment 2026-11-24T21:21:43.079Z -->

Pull request #368 merged: Review pane asks before landing a loop's design change when merging is on https://github.com/naeemba/dashboard/pull/368
