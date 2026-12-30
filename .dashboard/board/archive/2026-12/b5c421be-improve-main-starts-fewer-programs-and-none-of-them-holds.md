---
id: b5c421be-0113-4952-beec-d1dbf18eb3b9
title: "[Improve] Main starts fewer programs, and none of them holds the window"
column: Done
order: 845
priority: high
milestone: v3
parent: null
branch: improve-main-starts-fewer-programs-and-none
pullRequest: 867
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-30T14:29:05.659Z
updatedAt: 2026-12-30T16:05:53.331Z
finishedAt: 2026-12-30T16:05:53.331Z
---

- Now: 12% of the main process's work is starting programs such as git. The longest freezes, 0.25 to 0.4 s each, are single starts while the main process is large (340 to 505 MB).
- Not known: who asks for the starts. The callers are async, so the recording does not show them.
- Better, in this order:
  1. Count on a test copy with several projects and worktrees which programs start, how often and for whom.
  2. Drop the repeated starts.
  3. If starts still hold the main process, start them from a helper process.
- Done when: the same test shows fewer starts, and no start holds the main process for over 50 ms, with before and after numbers in `docs/performance/history.md`.
- Where: the shared exec helper used by `git()` in `src/main/app/git.ts`
- Found in: a 20-minute CPU recording of the installed app at v3.0.0-alpha.2 with real projects, on 2026-12-30. The main process was busy 8.9% of the time.

<!-- comment 2026-12-30T15:24:47.376Z -->

Built and opened as https://github.com/naeemba/dashboard/pull/867 (label readme-ok, needs human review).
Seen, with the new `measure.mjs starts` (ten-project demo, main 300 MB bigger, 120 s, two runs each): programs started 564 -> 232; longest one start held main 33 and 58 ms -> 3 ms; total held 7.8 and 5.9 s -> 0.05 s. 370 of the 564 were the same five git questions about a project's forge, from the pull request sweep.
Done: the sweep keeps forge and git name for ten minutes, the manager's scan skips repositories with no worktrees, and the remaining git, gh, ps, du, systemctl and nvim calls start from a helper process (app-decision-6).
Checks: pnpm check passes typecheck and lint; one of 9,773 tests, runner-sandbox.test.ts, timed out under load and passes alone (18 of 18); the README step needs only the readme-ok label.
Open: the 0.25-0.4 s freezes never showed in the test, so record the installed app again after a rebuild and restart. A project whose remote moves forge takes up to ten minutes to be followed. The board sync's fast-forward still runs git in main.

<!-- comment 2026-12-30T15:24:52.729Z -->

Ship passed: PR #867 is open: main starts 232 programs instead of 564 in the same test, and no start holds it over 3 ms (58 before). It needs a human review, and a new recording of the installed app to confirm the 0.25-0.4 s freezes are gone.

<!-- comment 2026-12-30T15:25:54.652Z -->

Pull request #867 opened: [Improve] Start fewer programs from main, and from a helper process https://github.com/naeemba/dashboard/pull/867

<!-- comment 2026-12-30T15:54:40.707Z -->

Review loop converged, #867 is ready to merge. Two rounds, nothing left to fix: one unreadable project no longer fails the whole worktree scan (100c35cbb), and four comments were corrected (2127d40c0). main was merged in without conflicts (36ec64ba9). CI passes on that commit; the Windows job passed on its second run, after open-records.test.ts (not in this diff) timed out at 5 s on the first. Open for a person: the CodeQL thread on src/main/app/run-file.ts:24, code scanning alert 21, judged a false positive and needing no code change.

<!-- comment 2026-12-30T16:05:53.331Z -->

Pull request #867 merged: [Improve] Start fewer programs from main, and from a helper process https://github.com/naeemba/dashboard/pull/867
