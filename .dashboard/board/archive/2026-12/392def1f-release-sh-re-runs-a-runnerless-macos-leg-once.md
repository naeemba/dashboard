---
id: 392def1f-dec6-4a43-a286-8068ef106147
title: release.sh re-runs a runnerless macOS leg once
column: Done
order: 683
priority: low
parent: null
branch: release-sh-re-runs-a-runnerless-macos-leg-o
pullRequest: 528
createdAt: 2026-12-02T11:22:53.866Z
updatedAt: 2026-12-03T12:19:32.603Z
finishedAt: 2026-12-03T12:19:32.603Z
---

From research card 5ba68c32 (sweep of 51 sessions after 2.66.0, 2026-12-02). #8: in 3 of the last 3 releases (all 2026-12-01) attempt 1's macOS leg got no runner (runner_name empty, 0 steps), was cancelled at 15:00 and re-run as attempt 2; the 6 before passed first time. release.sh stops with 'Re-run the failed jobs, then --resume'. Want: when the only failed leg is cancelled with zero steps, gh run rerun --failed once and keep watching. scripts/release.sh, scripts/release-checks-step.mjs.

<!-- comment 2026-12-03T12:09:31.126Z -->

Pull request #528 opened: release.sh re-runs a runnerless macOS leg once https://github.com/naeemba/dashboard/pull/528

<!-- comment 2026-12-03T12:18:44.584Z -->

Review loop converged, ready to merge. 1 round, 3 low/nit findings fixed (ee830e8f, f73c969a, a3b83ead): runnerlessLegs returns '' unless the run's conclusion is 'failure' (a deliberately cancelled run is not re-run) with a test; workflow-decision-6 got its runnerlessLegs bullet; failedJobNames test in its own describe. None rejected, nothing open. CI passed on the head commit.

<!-- comment 2026-12-03T12:19:32.543Z -->

Pull request #528 merged: release.sh re-runs a runnerless macOS leg once https://github.com/naeemba/dashboard/pull/528
