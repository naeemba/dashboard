---
id: f1faa553-c17a-4f63-8ecf-aca0a59821b1
title: "Refusal and output wording: idle pane holding a worktree, budget gate next step, board --help, board show --brief"
column: Done
order: 467
priority: medium
parent: null
branch: refusal-and-output-wording-idle-pane-holdin
pullRequest: 552
createdAt: 2026-12-05T21:49:31.424Z
updatedAt: 2026-12-05T23:29:20.117Z
finishedAt: 2026-12-05T23:29:20.117Z
---

Retro 2026-12-06. (1) pane start --in <worktree> refused '6:1 already has an agent at work in ...' while pane list said 6:1 done: say '6:1 is idle (done) and holds this worktree: pane send 6:1 to continue it, or pane release 6:1'. (2) pane claim/run at the budget gate said 'read 1 hour ago: too old to say' (exit 1); main took 4 calls to find it should pane start (which queues): name the next command. (3) board add --help answered 'add needs a title before its flags' plus an unrelated 'board written here only, not on origin: cannot lock ref' though nothing was written: support --help per subcommand, and print the write warning only when something was written. (4) board show for 6 cards printed 28KB: add --brief (title, column, branch, PR, notes' first lines, comment count). (5) feedback handled/link take one id each: take several ids, so triage of a long list is one call.

<!-- comment 2026-12-05T21:57:54.939Z -->

Also: friction b20235ad (2026-12-05T21:57:35Z) logged start-failed at error level, 'card 0123d7ae has no worktree to review; ship it first', for a review queued (q14886) on a card whose worktree existed; the review then started on #548 in pane 2:1 anyway. Find why the second start read no worktree (a duplicate review start racing the first?) and make it needless, not an error, as #547 did for the other needless starts.

<!-- comment 2026-12-05T23:14:19.807Z -->

Pull request #552 opened: Refusal and output wording: idle pane holding a worktree, run's next step, board help and show --brief, feedback over several ids https://github.com/naeemba/dashboard/pull/552

<!-- comment 2026-12-05T23:27:45.585Z -->

Review loop: 1 round, floor-addressed, CI green on head. Fixed: board_show docs/fixtures now { ids: [...] }, test for the 'not on origin' warning in the checkout, comment re-wrap. Left open (low): ship-flow and review-flow refusals still say '<pane> has an agent at work' for a done holder (item 1's wording reaches only pane start --in; the other doors need worker state threaded in, a follow-up); -h/--help anywhere in args prints usage (kept on purpose). Converged, ready to merge.

<!-- comment 2026-12-05T23:29:20.068Z -->

Pull request #552 merged: Refusal and output wording: idle pane holding a worktree, run's next step, board help and show --brief, feedback over several ids https://github.com/naeemba/dashboard/pull/552
