---
id: 1563ea49-11d4-47db-b936-756b97697634
title: 'workers.model: a hand-written "none" is read as a model called none'
column: Done
order: 515
priority: medium
parent: null
branch: workers-model-a-hand-written-none-is-read-a
pullRequest: 611
createdAt: 2026-12-07T15:04:51.005Z
updatedAt: 2026-12-08T15:37:49.795Z
finishedAt: 2026-12-08T15:37:49.795Z
---

parseSettings reads workers.model with modelOf (src/shared/settings/settings.ts:340), which accepts any non-empty string, while the settings file's word for no value is none (workerCap reads workers.totalCap: "none" as null). Writing "model": "none" by hand to fall back to Claude Code's own model makes every worker started without --model run --model none, and its turn fails until the file is fixed. Reuse the shared none-reader PR #595 is asked to add for workers.everyModel. Issue: https://github.com/naeemba/dashboard/issues/596 Review: https://github.com/naeemba/dashboard/pull/595#discussion_r4827236247

<!-- comment 2026-12-08T15:30:49.664Z -->

Pull request #611 opened: A hand-written workers.model of none reads as no model https://github.com/naeemba/dashboard/pull/611

<!-- comment 2026-12-08T15:36:49.072Z -->

Review loop converged in 1 round with no findings and no fix commits; CI green on the head commit. Converged, ready to merge.

<!-- comment 2026-12-08T15:37:49.714Z -->

Pull request #611 merged: A hand-written workers.model of none reads as no model https://github.com/naeemba/dashboard/pull/611
