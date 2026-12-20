---
id: 91b3f472-cbc4-4f64-a45c-b2de745e3998
title: "pr land and pr wait answers: a kept pane is said, no fixed minute without CI, and a failed check names what failed"
column: Done
order: 493
priority: medium
parent: null
branch: pr-land-and-pr-wait-answers-a-kept-pane-is
pullRequest: 585
createdAt: 2026-12-07T13:44:03.006Z
updatedAt: 2026-12-07T14:39:43.888Z
finishedAt: 2026-12-07T14:39:43.888Z
---

- `pr land` merged and kept the pane without a line main looks for; main reported the pane empty twice and the person asked "what is the open pane?" (new-crm), and "why the pane is open?" (dashboard, "kept 1:1: it has the keyboard" above the verdict).
- tech-news-channel has no CI: each land waited the fixed NO_CHECKS_WAIT_MS minute before "merged …, a repository with no CI": 9 lands, about a minute each, in the foreground before an hourly deadline.
- `pr wait` on a failure printed the status table about six times, then "a check failed"; finding the flaky test (not in the diff) took 7 calls and a wrong-folder vitest run.
- Main greps the land's output file for the verdict after every background land (11 times in ledger).

Wanted: when a land keeps the pane, its last line says so with the reason and `pane finish <id>`, in the verdict line itself; the checks count is asked before the wait and the wait skipped when the repository has none (or remembered per repository); a failed wait prints the failing job's test names and assertion lines and whether those files are in the diff, without the repeated table; the verdict is the only thing on the last line so a completion notice carries it.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-07T14:14:28.204Z -->

Pull request #585 opened: pr land and pr wait: a kept pane in the verdict, no minute's wait where no CI is coming, a failed check as its tests https://github.com/naeemba/dashboard/pull/585

<!-- comment 2026-12-07T14:38:46.795Z -->

Review loop on #585: floor-addressed after 2 rounds, 9 findings addressed, 0 rejected, commits 81b8daf8 bbd8e5c9 3001a2a2, final check accepted both round 2 commits, no conflict with main, nothing waiting on a person. Marked ready; pr wait exited 0, CI passed on the head commit. Converged, ready to merge. One design change from the card: round 1 narrowed the skipped minute, it is skipped only when the head commit is over a minute old (a fresh push with no checks yet still waits), and a failed read of the checks is asked again rather than kept.

<!-- comment 2026-12-07T14:39:43.850Z -->

Pull request #585 merged: pr land and pr wait: a kept pane in the verdict, no minute's wait where no CI is coming, a failed check as its tests https://github.com/naeemba/dashboard/pull/585
