---
id: 823added-5c60-4833-8caa-1618e962c2c0
title: "Manager: the selected row's detail shows in a preview column on the right"
column: Done
order: 711
priority: medium
parent: null
branch: manager-the-selected-row-s-detail-shows-in
pullRequest: 703
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-21T15:27:13.411Z
updatedAt: 2026-12-22T11:41:24.672Z
finishedAt: 2026-12-22T11:40:44.660Z
---

Card 7 of the manager redesign (research comment on card a6f82c29, concept A mockup). A right-hand preview for the selected row: a question with its numbered answers (digits answer, as today), a card's flight line, a job's log tail, a PR's failed checks, a pane's tail. It replaces the tail block drawn under a row; the Recent activity column goes. Right/Left move between the list and the preview only when the preview has rows (keyboard first, conventions-rule-1); help blurb (keys-rule-2). What the preview holds for each row kind in a module with a test (workflow-rule-2). Screenshots via scripts/performance/screenshot.mjs. Docs: docs/manager/README.md.

<!-- comment 2026-12-22T10:52:02.782Z -->

Pull request #703 opened: Show the selected manager line's detail in a preview column https://github.com/naeemba/dashboard/pull/703

<!-- comment 2026-12-22T10:52:44.228Z -->

Pull request #703 opened: Show the selected manager line's detail in a preview column https://github.com/naeemba/dashboard/pull/703

<!-- comment 2026-12-22T11:15:18.668Z -->

Review loop: 1 round, converged, ready to merge. Fixed 5 (preview focus drops when the question changes, status hint reads the manager-open binding, docs Files list, worktree preview tests, comments). Rejected 2 (README alt text must change for the readme check; .manager-lists[hidden] is required by hidden-rule.test.ts). Merged main to clear conflicts in help.ts and manager-view.ts: kept main's hold line, dropped the activity column, trimmed the manager blurb to 60 words. CI green on the head. Open: docs/screenshots/manager.png still shows the old Recent activity column; wants a retake via scripts/performance/screenshot.mjs.

<!-- comment 2026-12-22T11:33:00.555Z -->

Screenshot retaken with scripts/performance/screenshot.mjs on the merged build (48fd373ee): Needs you card selected, preview column on the right. Main moved twice more; merged both times: the away line sits under the projects in the left column, the preview handles away rows and failed-job needs (by log path; the page has no log read, so no log tail yet), manager blurb kept at 60 words. pnpm check and CI green on the head. Ready to merge.

<!-- comment 2026-12-22T11:40:44.483Z -->

Pull request #703 merged: Show the selected manager line's detail in a preview column https://github.com/naeemba/dashboard/pull/703

<!-- comment 2026-12-22T11:41:24.573Z -->

Pull request #703 merged: Show the selected manager line's detail in a preview column https://github.com/naeemba/dashboard/pull/703
