---
id: a57788d0-eef4-4c10-84ef-9151f93399e3
title: The app names no skill in what it tells an agent
column: Ship
order: 2
priority: high
milestone: v3/column workflows
parent: null
branch: the-app-names-no-skill-in-what-it-tells-an
pullRequest: 862
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-30T14:24:51.736Z
updatedAt: 2026-12-30T14:37:55.795Z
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
