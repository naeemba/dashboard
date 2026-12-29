---
id: 375033e5-9ced-41fd-a946-27a091bb0de1
title: A card that enters a column with an instruction starts an agent, and its pass or fail moves the card
column: Done
order: 826
priority: high
milestone: v3/column workflows
parent: null
branch: a-card-that-enters-a-column-with-an-instruc
pullRequest: 839
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-29T11:52:16.678Z
updatedAt: 2026-12-29T17:13:51.600Z
finishedAt: 2026-12-29T17:13:51.600Z
---

A column in the board's file can have an instruction, and where the card goes on pass and on fail. A card that enters it starts a fresh agent, which reports its result with one command, and the app moves the card.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 4. All else on a column is optional: an instruction, where to go on pass, where to go on fail, where the card sits while the run works, the agent and model, and the three pull request settings (16).
- 5. A column with only a name and a type starts nothing. Cards move there by hand.
- 7. A card that enters a column with an instruction starts a run, whoever moved it: a person, an agent's command, a pull request or another run's result. Reordering inside the column starts nothing, and neither does a move that arrived from git.
- 8. With two people's apps on one board, only one starts the run: the app the move was made in, or for a pull request, the one that has the card's worktree.
- 9. Each run is a fresh agent in the card's worktree, on the card's branch. The app makes both if they are missing. The agent gets the card with its comments, the instruction, and how to report its result. It gets nothing of an earlier run's conversation.
- 10. The agent reports its result with one command. The app acts on that alone, never on what the agent wrote. A skill needs no rule of its own for this. An agent in the sandbox can report too.
- 11. **Pass** moves the card to the column named for pass. **Fail** moves it to the one named for fail. The reason goes on the card as a comment, so the next agent reads it. With no column named, the card stays, marked passed or failed, and is in what needs you.
- 13. An agent that stops without a result is asked for it once. Without one after that, the run has ended, the card stays and the app tells you.
- Tried from start to end on a QA column between Doing and Review: one card passes, one fails and goes back with its reason.
- The agent of a run closes when the run ends, and the next run waits, and says so, while its files are not committed (from 15).
- Runs use the same queue and limits as any worker (from 15).
- A column named Ship or Review that has an instruction runs it instead of what it does today. Without one it goes on as today.
- Of 4, only the instruction and the two columns for pass and fail are in this card. Of 8, the part on pull requests comes with a later card.

## Not included

- The question result, the limits on fails, showing the run on the card, agent and model, pull request settings, and the form. Until the question result is built, only pass and fail can be reported.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

faf6ad7f-dd9e-4d25-a14d-49bbb4393903 (A board can have any columns, with any names)

<!-- comment 2026-12-29T14:30:51.319Z -->

When you try the QA column in a test copy of the app (never the running one, and without copying the person's sign-in into it), also look at a board with only Ideas, Building and Shipped on screen: add, move and count cards there. #838 tried that only in tests. In the pull request, say what you saw.

<!-- comment 2026-12-29T15:24:50.748Z -->

Pull request #839 opened: A column's instruction starts an agent, and pass or fail moves the card https://github.com/naeemba/dashboard/pull/839

<!-- comment 2026-12-29T16:21:11.924Z -->

Review of #839 converged, ready to merge. 3 rounds, 14 findings fixed, 0 rejected, nothing open. CI passes on b54b7a513, after merging main in and fixing a new test that failed on Windows only. Added by the review, not in the card: a card's next run, or its ship while a run is on the card, waits while you are talking to that card's agent, until you release its pane.

<!-- comment 2026-12-29T16:41:46.129Z -->

Decided by the person on 2026-12-29: a run ends when its agent reports the result; that is the agent's last step. Everything the next agent needs goes on the card as the comment, before or with the result. So the next run, and a ship, never wait for a conversation with the last agent: its pane closes and the next one starts. This replaces the waiting added in the review of #839.

<!-- comment 2026-12-29T17:12:43.542Z -->

The waiting is out of #839, as decided: once a run's result is reported, its pane closes and the next run starts, even if you were typing to it. A ship still waits for a run that has not reported. The prompt has the agent put what it tried, what it saw and what has to change on the card first. Tried in a test copy on dc9c04594: pass, fail, typed to before reporting, and Escape after reporting. Re-review clean, no open threads, CI passes on dc9c04594. Ready to merge. Follow-up: aefcc71b, origin keeps a card's old column while the checkout has uncommitted changes.

<!-- comment 2026-12-29T17:13:51.442Z -->

Pull request #839 merged: A column's instruction starts an agent, and pass or fail moves the card https://github.com/naeemba/dashboard/pull/839
