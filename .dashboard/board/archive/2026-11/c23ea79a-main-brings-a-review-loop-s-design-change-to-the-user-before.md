---
id: c23ea79a-96cb-4eb2-a089-8eba8076219e
title: Main brings a review loop's design change to the user before landing
column: Done
order: 274
priority: medium
parent: null
branch: main-brings-a-review-loop-s-design-change-t
pullRequest: 338
createdAt: 2026-11-19T11:04:49.415Z
updatedAt: 2026-11-19T11:27:53.104Z
finishedAt: 2026-11-19T11:27:53.104Z
---

Retro 2026-11-19: on #329 the review loop replaced the card's rule (merge with no checks only when the repo has no workflows) with a heuristic (sample the last 20 merged PRs), and main landed it reporting only a status line. Add one sentence to main's prompt (src/main/workers/dispatch.ts, the part about worker reports and landing): when a worker's report says the review loop changed what the card asked for, or its design, main asks the user before landing instead of relaying it. Keep it one sentence; a test pins the prompt text if one does today.

<!-- comment 2026-11-19T11:08:52.907Z -->

Pull request #338 opened: Main asks the user before landing a review loop's design change https://github.com/naeemba/dashboard/pull/338

<!-- comment 2026-11-19T11:26:14.983Z -->

Review loop on #338: 2 rounds, ended floor-addressed. Round 1 fixed 4 of 5 findings (c541a47e). The one it rejected, docs/workers/README.md:178 about the land path when merging is on, is out of scope for this PR and stays open as later work. Round 2 fixed 3 low/nit findings (a757a5a8), and no review ran on that commit. No conflict with main. CI passed 5/5 on a757a5a8. Converged, ready to merge.

<!-- comment 2026-11-19T11:27:53.079Z -->

Pull request #338 merged: Main's prompt: ask before landing a review loop's design change; add a project before working in it https://github.com/naeemba/dashboard/pull/338
