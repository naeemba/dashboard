---
id: f7530d5f-1816-43c6-8937-e8149afff211
title: "A project says how to run its app in a worktree: a preview recipe work-card and the review prompt hand over"
column: Done
order: 518
priority: medium
parent: null
branch: a-project-says-how-to-run-its-app-in-a-work
pullRequest: 614
createdAt: 2026-12-07T13:42:51.335Z
updatedAt: 2026-12-09T09:17:21.130Z
finishedAt: 2026-12-09T09:17:21.130Z
---

ledger-cli-ui worktrees have no .env, database or signed-in session. Three sessions built a throwaway stack by hand (docker Postgres, .env, pnpm dev, sign-up by magic link from the server log, journal import): about 200 tool calls and 11 minutes, the review session rebuilding what the worker tore down an hour before. 5 of 12 workers shipped a UI change nobody saw in a browser, and main told the person so on five pull requests.

Wanted: a per-project preview recipe in the project's settings (.dashboard/ or projects.yaml): files to copy or link into a new worktree, the start command on the pane's $PORT, how to get a signed-in tab (a seed command or a note). work-card and the review prompt print it; a worker's running preview is kept for the review session of the same card rather than torn down. Start with the recipe and the handing over; say in the card's comments what was left out.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-09T09:01:19.460Z -->

Built: .dashboard/preview.md (prose the person writes), printed in the work prompt and review prompt; work-card skill has the worker check a UI change by it in a browser. Left out: keeping the worker's running preview alive for the review (a running server holds the pane and the review start; the review shares the worktree, so copied files stay, and the skill says to leave running what the recipe says to keep). No projects.yaml fields: file copying the app should do already fits worktreeSetup (ship-decision-11).

<!-- comment 2026-12-09T09:01:20.796Z -->

Pull request #614 opened: Hand a project's preview recipe to a card's worker and its review https://github.com/naeemba/dashboard/pull/614

<!-- comment 2026-12-09T09:16:33.048Z -->

Review loop converged in 2 rounds, ready to merge. Round 1: review prompt also gets LONG_RUNS with the recipe; recipe has its own length limit (8dc2c5bd). Round 2: fixed-width lines in the cut test (57b1d776); shared cutAtLastLine helper (d6e34492). Nothing open, no conflicts, CI green on the head commit.

<!-- comment 2026-12-09T09:17:21.062Z -->

Pull request #614 merged: Hand a project's preview recipe to a card's worker and its review https://github.com/naeemba/dashboard/pull/614
