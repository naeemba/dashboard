---
id: 0e63f5b8-3b1f-4579-a7ce-8403e8d95770
title: "The app has no process of its own for a column: with nothing set up, it does nothing"
column: Ship
order: 2
priority: high
milestone: v3/column workflows
parent: null
branch: the-app-has-no-process-of-its-own-for-a-col
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-29T11:54:24.450Z
updatedAt: 2026-12-30T14:18:30.813Z
---

The person decided on 2026-12-30: the app has no default process for any column. If a column has no instruction, a card that enters it starts nothing. No skill is built into the app: everyone brings their own. Started on the person's word, 2026-12-30.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 29. Boards of today get a type for each column and no rule at all: no instruction, no pass or fail, no pull request setting. Backlog and Todo are not started, Done is finished, Cancelled is cancelled, and any other column is in progress. From then on Ship and Review start nothing and a pull request moves nothing, until the person sets the columns up.
- 30. A worker can still be started on a card by command, with no rule on any column. The setting for automatic reviews (review.autoLoop) is gone: a review is a column's instruction.
- A card of today's board in Ship or Review with no instruction starts nothing, and a merged one stays where it is.
- `/start-task` is out of the app: the skill, its tests and docs, and every prompt that names it. The copy the app installed under ~/.claude/skills is deleted, as was done for work-card. A start on a card by command names no skill.
- The app never starts `/pr-loop` or `/mr-loop`, or any other review of its own, and nothing it says to an agent names them.
- A land that finds a conflict asks the agent on the branch in plain words to resolve it and push, in place of sending `/pr-conflicts`.
- No text the app gives an agent names `/build-task` or any other skill the app does not ship. An instruction the person wrote is theirs and is passed on as written.
- A column that has an instruction works as before.
- The docs of the board, ship, workers and settings say how to set a column up.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

2850437c-399a-4a94-a290-b1021b086684 (Start a column from an example: building a card, QA or review)

<!-- comment 2026-12-30T13:52:33.607Z -->

The person decided on 2026-12-30: this card also takes the /start-task skill out of the app. Everyone brings their own skills and the app forces no way of working. Remove the skill, its tests and docs, and what still names it, and have the app delete the copy it installed under ~/.claude/skills, as it did for work-card. A start on a card by command must not name the skill either. Still starts only once the person's boards are set up; 185ac1ea would make that quicker.

<!-- comment 2026-12-30T14:18:08.687Z -->

The person gave the word to start on 2026-12-30: what comment 1 says about waiting no longer holds.
