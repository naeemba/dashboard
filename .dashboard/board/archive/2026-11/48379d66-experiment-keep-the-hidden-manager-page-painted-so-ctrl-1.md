---
id: 48379d66-33c2-4fbe-90eb-0fb92b58e7ff
title: "Experiment: keep the hidden manager page painted so Ctrl+1 skips the GPU repaint"
column: Done
order: 660
priority: low
parent: null
branch: experiment-keep-the-hidden-manager-page-pai
pullRequest: 402
createdAt: 2026-11-16T14:49:26.436Z
updatedAt: 2026-11-26T14:29:26.378Z
finishedAt: 2026-11-26T14:29:26.378Z
---

From #314 (closed). Ctrl+1 to the manager takes about 88 ms median against 48 ms for a project tab. Most of the gap is the GPU redrawing the manager's text (~16 ms per arrival, ~30 ms in all), because hidden pages are moved off screen and lose their painted tiles. In one run, keeping the hidden manager painted brought Ctrl+1 to 56 ms, but alpha also moved to 56 ms. Hidden pages would also need `inert`, so they can't take focus or clicks.

Do: measure with measure.mjs manager-switch, 5+ runs each way, for both the manager and a project tab. Try keeping hidden pages painted (for example visibility or content-visibility rather than off-screen) with inert. Report the numbers. Ship it only if the manager switch gets faster and no tab gets slower; otherwise write the result in docs/performance/history.md and close. Do not bump the version.

<!-- comment 2026-11-26T10:43:18.634Z -->

Rescope from main, 2026-11-26 check: scripts/performance/measure.mjs has no manager-switch mode any more (removed with #314); its keys step's tab-switch line (measure.mjs:183) already times Ctrl+1. Measure with that, record the result in docs/performance/history.md, and only change the app if the numbers show a gain.

<!-- comment 2026-11-26T13:21:27.493Z -->

Pull request #402 opened: Record that keeping the hidden manager painted does not speed up Ctrl+1 https://github.com/naeemba/dashboard/pull/402

<!-- comment 2026-11-26T13:37:05.842Z -->

Review loop on #402: floor-addressed in 1 round. 2 docs threads (low, nit) fixed in 20ba6295 and 945274d2, final check accepted both, nothing open on the review side and no conflict with main. CI on 945274d2: the checks job and CodeQL passed; the windows job failed on 2 finished-work.test.ts tests that hit the 5 s timeout. The PR only changes docs/performance/history.md, and main's same workflow failed then passed today, so this looks like a flaky Windows test, not this PR. Re-run the windows job before merging.

<!-- comment 2026-11-26T14:12:49.813Z -->

Merged origin/main (with #404's Windows test fix) into #402 as 9df1b331, no conflicts. All checks passed on 9df1b331, windows included. Converged, ready to merge.

<!-- comment 2026-11-26T14:28:58.809Z -->

Merged origin/main twice more (#401, then #403, both editing docs/performance/history.md; merged cleanly, every section kept). Head e491c3aa: all checks passed. Converged, ready to merge.

<!-- comment 2026-11-26T14:29:26.280Z -->

Pull request #402 merged: Record that keeping the hidden manager painted does not speed up Ctrl+1 https://github.com/naeemba/dashboard/pull/402
