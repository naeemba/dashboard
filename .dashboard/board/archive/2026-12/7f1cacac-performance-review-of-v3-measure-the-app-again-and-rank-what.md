---
id: 7f1cacac-5539-4aec-a971-a4ba3e157d43
title: "Performance review of v3: measure the app again and rank what is slow or heavy"
column: Done
order: 832
priority: medium
milestone: v3
parent: null
branch: performance-review-of-v3-measure-the-app-ag
pullRequest: 847
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-28T16:32:35.467Z
updatedAt: 2026-12-30T00:32:57.302Z
finishedAt: 2026-12-30T00:32:57.302Z
---

Asked for by the person, 2026-12-28. Not to be started until they say so. Best run after 3e3dadd0 (main on the left), which rebuilds the project screen, and before the beta.

Why: the only full review was on 2026-11-02, on v2.41.1 (docs/performance/history.md, 'first profile'). Since then only single slow spots were fixed. The agent runner, the sandbox, manager pages with charts and the welcome screen came later.

What to do, with scripts/performance as docs/performance/README.md says, never on the installed app:
- Measure startup, memory, CPU when idle, typing delay, and switching projects and screens.
- Compare each with the numbers of 2026-11-02 and the fixes after it.
- Measure what is new: several agents working at once, an agent on the runner in its sandbox, a manager page with charts, a board of this repository's size.
- If possible, what the first one left out: the packaged app, macOS, a slower computer. Say which were not measured.

Result: a new section in docs/performance/history.md, ranked by what a person notices. Each finding has its number, where in the code it is, and a fix sized small, medium or large. No fixes in this card: the person picks which findings become cards.

<!-- comment 2026-12-29T14:57:13.330Z -->

From a talk on 2026-12-29. Not to be started yet.

What the person notices: the app feels laggy, mostly when switching between projects. It takes a while until the page is drawn and shown. Look at this first.

Measured on the running app (3.0.0-alpha.1+f14f84bae55e, up 21 hours, Linux, 16 cores; ps, memory is RSS, CPU is the average share of one core since each process started):
- App's main process: 488 MB, 13.9%
- Window and web pages (3 renderers): 821 MB, 6.4%
- Claude sessions (13): 2,375 MB, 4.4%
- Helper programs (6): 202 MB, 0.6%
- GPU process: 118 MB, 2.3%

Main averaged 2.2% over 21 hours on 2026-11-26 (docs/research/rust-or-tauri-rewrite.md), so it now uses about six times more. The cause is not known: it may be newer features, or only more projects and agents. Find out what it does so often. Memory is not comparable between the two: that report used PSS. Whether main's work is behind the slow switch is not known either.

Rust or Bun: the idea was Electron for the window, terminals and browser, with Rust behind it for heavy work. Possible, one part at a time, but not now. Remove needless work first. Bun can't replace the Node inside Electron, and the helper programs use too little for it to matter. Only if this review finds a heavy job that can't be avoided is that one job a candidate for Rust; the likeliest is the pane host's copy of each terminal's screen. The review should say so either way.

Main on the left (#828 to #834) was not in the measured build, so measure the switch again on main.

<!-- comment 2026-12-29T21:51:46.782Z -->

The person said to start it on 2025-12-30, beside the workflow cards, so other agents run checks on this machine meanwhile.
- Read the load average (uptime) before and after each timing and write it beside the number. Take every timing that goes in the report while the load is low: below about 4 on 16 cores. If it is high, do the work that does not depend on it (reading the code, counting how often main does something, CPU profiles that show where the time goes) and come back. Compare builds in turns (old, new, old, new), never one after the other.
- First: switching projects, on current main. Then: what main does so often when idle.
- Test copies only. The running app is never touched, apart from reading ps. Never copy the person's sign-in into a test copy: scripts/performance/stage-screenshots.sh does that, so leave that script alone; a script can stand in for the model.
- No fixes. Say plainly what was not measured.

<!-- comment 2026-12-29T23:21:30.278Z -->

Report: docs/performance/history.md, section 2026-12-30, in PR #847. Findings by what you notice: (1) main re-parses whole boards once more than 8 board folders are in use, and the window waits for it: one round 95 ms with 8 folders, 809 ms with 9 (small fix); (2) the same reads double the launch, 0.65 s to 1.4 s (medium); (3) the 5 s sweep reads every card file even within the limit (medium); (4) main reads every open project's whole conversation at launch, about 1 GB for ten projects (medium); (5) the manager starts a program per project and worktree every 15 s (small); (6) a disk sync per saved agent record (small). Main on the left did not change switching. Rust or Bun: not now. Raw results: ~/.cache/performance-review-7f1cacac/results.

<!-- comment 2026-12-29T23:22:09.686Z -->

Pull request #847 opened: [Docs] Report the second performance review and add its measurements https://github.com/naeemba/dashboard/pull/847

<!-- comment 2026-12-29T23:25:31.722Z -->

The review loop of #847 was stopped at the person's word before a laptop restart (2026-12-30). Everything is pushed; no review has finished. Start it again only when they say.

<!-- comment 2026-12-30T00:27:10.985Z -->

Review loop of #847 converged in 3 rounds, ready to merge: 16 findings fixed, none rejected, none open. The pull request is still a draft, so CI was not waited on, and the loop returned no final check result. Two findings in the report changed from comment #3: (4) main holds 504-804 MB private at launch with eight long conversations, not about 1 GB (that was RSS); (5) the manager starts 17 programs a scan, about every 32 s when nothing happens, and needs no fix of its own once (4) is fixed. Findings 1, 2, 3 and 6 stand.

<!-- comment 2026-12-30T00:32:57.168Z -->

Pull request #847 merged: [Docs] Report the second performance review and add its measurements https://github.com/naeemba/dashboard/pull/847
