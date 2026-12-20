---
id: dfa146c9-4660-436a-ac0c-4c7f233347c1
title: ship and review into a worktree an idle pane holds say so, not 'has an agent at work'
column: Done
order: 472
priority: low
parent: null
branch: ship-and-review-into-a-worktree-an-idle-pan
pullRequest: 557
createdAt: 2026-12-05T23:28:25.102Z
updatedAt: 2026-12-06T11:58:36.368Z
finishedAt: 2026-12-06T11:58:36.368Z
---

Follow-up to #552: pane run --card/--in into a worktree a done worker holds now answers '6:1 is idle (done) and holds <worktree>: pane send 6:1 to continue it, or pane release 6:1' (worktree-held.ts). board ship and board review in the same case still say '6:1 has an agent at work', because those flows had no access to the pane's state. Give them the pane state and the same message, through worktree-held.ts.

<!-- comment 2026-12-06T11:43:34.992Z -->

Pull request #557 opened: ship and review into a worktree an idle pane holds say so, as pane run does https://github.com/naeemba/dashboard/pull/557

<!-- comment 2026-12-06T11:57:33.363Z -->

Review loop converged in 2 rounds. Round 1 fixed 3 findings in d2d88d6c: ship/review now take one worktreeHeld answer instead of two ports paired at each call site; a sweep review's hold is noted once per holding pane; projectOfFolder moved to its own module. CI green on the head commit. Converged, ready to merge.

<!-- comment 2026-12-06T11:58:36.331Z -->

Pull request #557 merged: ship and review into a worktree an idle pane holds say so, as pane run does https://github.com/naeemba/dashboard/pull/557
