---
id: 9f552849-bd19-49cc-b08e-7ba915970cad
title: Background-task test fixture does not match the session's stream
column: Done
order: 707
priority: low
parent: null
branch: background-task-test-fixture-does-not-match
pullRequest: 668
createdAt: 2026-12-19T19:25:08.439Z
updatedAt: 2026-12-19T20:59:20.321Z
finishedAt: 2026-12-19T20:59:20.321Z
---

**[low]** [out-of-scope] The fixture in `names a background shell command by its Bash call's description` (line 128, from `main`) is not what the session sends, and it hid the four-word bug.

Its `background_tasks_changed` entry carries `tool_use_id: 'b1'` and `description: command`. In a captured stream (`claude -p --output-format stream-json`) the listing has no `tool_use_id`, and its `description` is the call's description, not the command. Only `task_started` names the call. Listing the task with its id already set, the test passed while every real row fell back to `shortCommand` and read "Print the date every".

The new test below it (ea111061) pins the real order. Fix: put this fixture in the same shape: no `tool_use_id` on the listing, and `description: 'Land pull request 635'` on both messages.

Issue: https://github.com/naeemba/dashboard/issues/663
Review: https://github.com/naeemba/dashboard/pull/652#discussion_r4989558940

<!-- comment 2026-12-19T20:26:21.205Z -->

Stopped before a PR: depends on #652. The fixture fix (listing with no tool_use_id, description 'Land pull request 635' on both messages) fails on main: call stays null, because main's merged() in src/shared/chat/chat-tasks.ts drops the tool_use_id the task_started brings. Only #652 (ea111061) carries it. The fixture change belongs in #652 itself (it is that PR's review comment, same file, the test just above ea111061's), or here once #652 is merged.

<!-- comment 2026-12-19T20:50:18.666Z -->

Pull request #668 opened: Give the background-command test the listing the session really sends https://github.com/naeemba/dashboard/pull/668

<!-- comment 2026-12-19T20:58:58.163Z -->

Converged, ready to merge. The review loop ran 1 round with one nit: the comment 'The order the session sends them in' also described the test above it once that test took the real shape. Fixed in 99d918575. CI is green on the head commit and nothing is open.

<!-- comment 2026-12-19T20:59:20.292Z -->

Pull request #668 merged: Give the background-command test the listing the session really sends https://github.com/naeemba/dashboard/pull/668
