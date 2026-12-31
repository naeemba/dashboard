---
id: 0e63f5b8-3b1f-4579-a7ce-8403e8d95770
title: Ship, Review and pull requests do nothing until a column says so
column: Done
order: 853
priority: high
milestone: v3/column workflows
parent: null
branch: ship-review-and-pull-requests-do-nothing-un
pullRequest: 875
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-29T11:54:24.450Z
updatedAt: 2026-12-31T11:24:04.071Z
finishedAt: 2026-12-31T11:24:04.071Z
---

Part 3 of 3 of "the app has no process of its own", split on 2026-12-30. The person decided: if a column has no instruction, a card that enters it starts nothing, whatever the column is called.

## Done when

- 29. Boards of today get a type for each column and no rule at all: no instruction, no pass or fail, no pull request setting. Backlog and Todo are not started, Done is finished, Cancelled is cancelled, and any other column is in progress. From then on Ship and Review start nothing and a pull request moves nothing, until the person sets the columns up.
- A card of today's board in Ship or Review with no instruction starts nothing, and a merged one stays where it is.
- A start on a card by command no longer moves it to Doing, which it finds by name today. The column's `working` setting still does.
- A column that has an instruction or a pull request setting works as before.
- The docs of the board, ship, workers and settings say how to set a column up.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

The app names no skill in what it tells an agent (part 1), then The app starts no review of its own (part 2).

<!-- comment 2026-12-30T13:52:33.607Z -->

The person decided on 2026-12-30: this card also takes the /start-task skill out of the app. Everyone brings their own skills and the app forces no way of working. Remove the skill, its tests and docs, and what still names it, and have the app delete the copy it installed under ~/.claude/skills, as it did for work-card. A start on a card by command must not name the skill either. Still starts only once the person's boards are set up; 185ac1ea would make that quicker.

<!-- comment 2026-12-30T14:18:08.687Z -->

The person gave the word to start on 2026-12-30: what comment 1 says about waiting no longer holds.

<!-- comment 2026-12-30T14:21:15.209Z -->

Nothing was built, committed or opened. The card is too big for one pull request a person can review: it reaches about 88 files in src (tests included) and about 25 docs, and holds three changes that can each merge alone.

What has to change: split it into three cards, in this order. The spec is already approved, so /break-down can do it.

1. Skills out of the prompts. Remove /start-task and delete its installed copy, as was done for work-card. A start by command uses plain words: agentWorkPrompt in src/main/ship/work-prompt.ts already does that for sandboxed agents. A land with a conflict asks in plain words (src/main/workers/session-worktrees.ts). No /build-task or other skill in any prompt.
2. The app's own review out. Remove the review start, its prompt, the pr-loop install check (review-loop-install.ts) and review.autoLoop. src/main/ship/review-flow.ts cannot simply be deleted: it also removes the worktrees of finished cards, and that has to stay, or every merged card leaves a folder on disk.
3. Column names do nothing. Ship and Review start nothing without an instruction (src/shared/board/column-entry.ts), and pull requests move cards by settings only (pullRequestColumnIndex in src/shared/board/board.ts falls back to names today). Plus the docs on how to set a column up.

Already there: column types from their names, instructions, results and the pull request settings.

For the person to decide:
- Does review.autoMerge go with autoLoop, and autoMerge in projects.yaml? The card names only autoLoop, but autoMerge would switch nothing once the review is gone. Suggested: remove both.
- Do `board review` and the board_review tool go? They only start the app's review. Suggested: remove.
- A start by command moves the card to Doing by the column's name (src/main/actions/card/start.ts). Does that stop? Suggested: yes, in part 3.

Before parts 2 and 3 run in the app: on this branch, this project's column-settings.json gives only Ship an instruction (/build-task), Review has none, and no column has a pull request setting. After part 2 a card in Review gets no review; after part 3 a merged card does not go to Done.

<!-- comment 2026-12-30T14:21:20.065Z -->

Ship failed: Too big for one pull request, so nothing was built. Split it into three cards: skills out of the prompts, the app's own review out, then column names do nothing. The comment has the split and three questions for the person.

<!-- comment 2026-12-30T14:25:18.869Z -->

Split into three cards, agreed by the person on 2026-12-30, who said yes to all three questions of the run. This card is now part 3 alone: its description is the current one, and the earlier comments are about the whole.

<!-- comment 2026-12-31T10:48:59.510Z -->

For the run in Doing: this card was built by its run in Ship, from before the columns were changed on 2026-12-31. If its pull request is open when you start, change nothing and report pass at once, so it goes on to Review.

<!-- comment 2026-12-31T10:50:29.260Z -->

Built in pull request #875 (commit b7698c0eb), open against main, not reviewed or merged. It merges cleanly with main.

What changed: a card entering a column starts an agent only when the column has an instruction, whatever its name. A pull request moves a card only to columns with a pull request setting; its number and comment are still written on the card. board ship and pane start --card leave the card in its column; the working setting still moves it. Help, usage and the docs of board, ship, workers and settings match (board-decision-39).

What I saw: pnpm check passes (9549 tests). With the old behaviour by name put back, the new tests fail. Not tried by hand in the app.

For the person, before restarting onto a build with this: this project's board on main has no pull request setting on any column, so a merged card would stay where it is. docs/board/README.md, 'Set up a board that went by the names', has the settings to copy. Other projects' boards need the same, and an instruction on each column that should start work.

Known limit: with no column set for merged pull requests, a merged card shipped again can lose its new worktree once its pane closes. Uncommitted files and the branch are kept.

<!-- comment 2026-12-31T10:50:33.821Z -->

Ship passed: Built in pull request #875, checks pass, needs a human review. Before restarting onto it, add the pull request settings to this project's columns, or merged cards stay where they are.

<!-- comment 2026-12-31T10:50:45.130Z -->

Pull request #875 opened: [Feature] Start and move nothing until a column's settings say so https://github.com/naeemba/dashboard/pull/875

<!-- comment 2026-12-31T10:51:05.144Z -->

Run in Doing: changed nothing, as comment 6 asks. Pull request #875 is open at b7698c0eb, the same commit as this worktree, which is clean. Its 6 CI checks were still pending when I looked, and GitHub had not yet worked out whether it merges cleanly. I ran no checks again; comment 7 has what was built and seen.

<!-- comment 2026-12-31T10:51:09.134Z -->

Doing passed: Already built in pull request #875, which is open at b7698c0eb; nothing changed in this run. Its CI was still pending, so Review should check it.

<!-- comment 2026-12-31T11:22:59.359Z -->

Review loop on #875: ready to merge at a261cb43b, not merged. CI is green and pnpm check passes on that commit (9577 tests). Not tried by hand in the app.

Fixed, 7 of 7 comments, none turned down:
- After board ship A, then board ship B, B's agent was told nobody else was working, because A now stays in Todo. The brief now lists every card with a branch whose work isn't over, and a milestone's next: skips cards that have a branch.
- The board README's setup section says what a board loses until it is set up. Old decisions, rules and comments no longer state the old behaviour.
- The worktree sweep reads only the card's own column, and its two weak tests now guard it. An unused isOn is gone. The description is right about working.
- Main was merged in: conflicts in docs/manager/README.md and a comment in page-sync.ts. Two lines main had just added about 'a card in Review' were corrected in the same merge. Nobody reviewed that merge.

Card made: e25da295, the starts and cards measurements put no card in flight.

For the person:
- Before restarting onto a build with this, add pullRequestOpened, pullRequestMerged and pullRequestClosed to this project's columns (none has them on main today) and to other boards that went by names. Cards don't catch up: one merged an hour before Done gets its setting stays put until moved by hand.
- On a board with no column for merged pull requests, agents are still told that main moves the merged card to the finished column. If merged cards should really stay put, drop that sentence in src/main/workers/dispatch.ts and guides.ts.
- Known limit, in the docs: on such a board a merged card shipped again can lose its new worktree once its pane closes. Uncommitted files and the branch are kept.

<!-- comment 2026-12-31T11:23:03.361Z -->

Review passed: #875 is ready to merge at a261cb43b: all 7 review comments fixed, main merged in, CI green. Before restarting onto it, add the pull request settings to the board's columns, or merged cards stay where they are.

<!-- comment 2026-12-31T11:24:04.070Z -->

Pull request #875 merged: [Feature] Start and move nothing until a column's settings say so https://github.com/naeemba/dashboard/pull/875
