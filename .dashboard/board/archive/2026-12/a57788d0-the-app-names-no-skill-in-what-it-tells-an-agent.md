---
id: a57788d0-eef4-4c10-84ef-9151f93399e3
title: The app names no skill in what it tells an agent
column: Done
order: 841
priority: high
milestone: v3/column workflows
parent: null
branch: the-app-names-no-skill-in-what-it-tells-an
pullRequest: 862
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-30T14:24:51.736Z
updatedAt: 2026-12-30T15:18:58.742Z
finishedAt: 2026-12-30T15:18:58.742Z
---

Part 1 of 3 of "the app has no process of its own", split on 2026-12-30. The person decided: no skill is built into the app for working on a card. Everyone brings their own.

## Done when

- `/start-task` is out of the app: the skill, its tests and docs, and every prompt that names it. The copy the app installed under ~/.claude/skills is deleted, as was done for work-card.
- 30 (its first half). A worker can still be started on a card by command. Its prompt says the work in plain words and names no skill.
- A land that finds a conflict asks the agent on the branch in plain words to resolve it and push, in place of sending `/pr-conflicts`.
- No text the app gives an agent names `/build-task` or any other skill the app does not ship. An instruction the person wrote is passed on as written.
- Ship, Review and pull requests go on as today.

## Not included

The review the app starts itself, with `/pr-loop` and `/mr-loop`: part 2. What a column does by its name: part 3.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29.

<!-- comment 2026-12-30T14:38:11.514Z -->

Built in commit 73ca44b11, pull request #862 (https://github.com/naeemba/dashboard/pull/862).
Done: /start-task is gone (skill, tests, docs, prompts), and each launch deletes the installed copy, so it stays in ~/.claude/skills until the app is rebuilt and restarted. board ship starts a worker on a plain-words prompt (work-prompt.ts). A land with a conflict asks the agent on the branch in plain words to merge the base, resolve, run the checks and push (session-worktrees.ts). /simplify is out of the /create-task text. Reason recorded as skills-decision-7.
Seen: pnpm check passes (9759 tests); putting each removed piece back failed its test. It merges cleanly with main as of now. Not tried in the running app; CI on the pull request was not waited on.
Behaviour to know in review: shipped workers are no longer told to reproduce first, plan, or stop on overlapping work, and run at workers.effort or the default instead of high effort.
Left: /pr-loop and /mr-loop in the review the app starts (part 2), what a column does by its name (part 3).

<!-- comment 2026-12-30T14:38:16.769Z -->

Ship passed: Pull request #862 is open: /start-task is out of the app, and workers and conflict hand-offs get plain-words prompts naming no skill. pnpm check passes; CI was not waited on, it was not tried in the running app, and it needs a human review.

<!-- comment 2026-12-30T14:38:53.987Z -->

Pull request #862 opened: [Feat] Tell agents the work in plain words, naming no skill https://github.com/naeemba/dashboard/pull/862

<!-- comment 2026-12-30T15:12:04.217Z -->

Review loop on #862 finished (floor-addressed, 2 rounds): converged, ready to merge. 11 findings addressed, 0 rejected; CI passed on the head commit dccbd4cec. One narrowing of the card: /start-task is deleted only when it matches the hash the app recorded, so an edited copy, or one installed by 2.x, stays on disk and is documented as such. The copy on this machine matches and goes on the first launch of a build with this change. Not tried in the running app.

<!-- comment 2026-12-30T15:18:58.742Z -->

Pull request #862 merged: [Feat] Tell agents the work in plain words, naming no skill https://github.com/naeemba/dashboard/pull/862
