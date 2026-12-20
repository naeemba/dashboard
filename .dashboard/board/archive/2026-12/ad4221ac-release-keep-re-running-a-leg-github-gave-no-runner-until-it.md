---
id: ad4221ac-e1a9-4197-8749-8c30ac842fbb
title: "Release: keep re-running a leg GitHub gave no runner until it builds, capped"
column: Done
order: 450
priority: medium
parent: null
branch: release-keep-re-running-a-leg-github-gave-n
pullRequest: 531
createdAt: 2026-12-03T14:21:15.650Z
updatedAt: 2026-12-04T10:09:16.397Z
finishedAt: 2026-12-04T10:09:16.397Z
---

User ask 2026-12-03: a macOS leg with no runner must not block the release; publish without it, keep retrying it until a runner takes it, and add its files to the release afterwards.
Facts: GitHub itself cancels a hosted job no runner acquired after ~15 min ('The job was not acquired by Runner of type hosted even after multiple attempts'; 'Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times.'), not our timeout-minutes: 45 (.github/workflows/release.yml:105), which counts only once a job runs. Happened in 4 of the last 4 releases.
1. Publish without a late leg: in release.yml, publish when every leg that ran either succeeded or was cancelled with zero steps (runnerless); a leg that failed with steps still keeps the release a draft, as now. The notes' download list says which platform is still building ('macOS: coming shortly').
2. Late upload: a re-run of a runnerless leg uploads into the already-published release (gh release upload --clobber works on a published release) and then rewrites the notes' download list, so the macOS files and latest-mac.yml appear when built. Mac auto-update sees the version only once latest-mac.yml is there; Linux and Windows update at once.
3. Retry until a runner takes it, capped: a workflow_run workflow on Release completion (actions: write) re-runs the failed jobs when every failure is runnerless, waiting between attempts, up to a cap (e.g. 10 attempts or 6 hours; a repo variable), and comments/annotates each attempt. Covers releases from release.sh, the Actions tab and tag pushes alike. #528's once-only re-run in release.sh becomes: release.sh finishes when the release is published and says which leg is still retrying in the background.
4. One decision module (is every failure runnerless; may another attempt start) shared by the workflow step and release.sh, with tests over real job payloads (run 46709083954 attempt 1, run 47123729386 attempt 1).
Docs in docs/workflow (or the release feature's docs).

<!-- comment 2026-12-04T09:40:15.654Z -->

Pull request #531 opened: Release: publish without a leg GitHub gave no runner, and re-run it until it builds https://github.com/naeemba/dashboard/pull/531

<!-- comment 2026-12-04T10:07:58.913Z -->

Review loop: converged, ready to merge. 2 rounds, ending floor-addressed (floor low). 6 findings addressed, 0 rejected; commits 44bde5c5, ceee5cec, 2a0d4233, aa37c80e. No conflicts with main; CI green on the head commit. The design is as the card asked.

<!-- comment 2026-12-04T10:09:16.319Z -->

Pull request #531 merged: Release: publish without a leg GitHub gave no runner, and re-run it until it builds https://github.com/naeemba/dashboard/pull/531
