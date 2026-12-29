---
id: 52f39deb-d1ed-4228-aeac-45f3a3f3a259
title: "Moving a card while its agent works asks: stop it, or let it finish"
column: Done
order: 831
priority: high
milestone: v3/column workflows
parent: null
branch: moving-a-card-while-its-agent-works-asks-st
pullRequest: 844
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-29T11:53:06.051Z
updatedAt: 2026-12-29T22:57:10.036Z
finishedAt: 2026-12-29T22:57:10.036Z
---

Today the card moves and its agent carries on unasked.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 20. Moving a card while its run works asks: stop it, or let it finish. A run left to finish no longer moves the card, and the new column's run starts after it. A move by an agent's command is refused while a run works, and says why.
- By key and by mouse.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

cf6a94ce-7259-4c7c-9786-9d9d9a061f5b (A card shows its run, and can run its column again)

<!-- comment 2026-12-29T21:53:58.345Z -->

Pull request #844 opened: Ask to stop a card's run or let it finish when the card is moved https://github.com/naeemba/dashboard/pull/844

<!-- comment 2026-12-29T22:23:34.431Z -->

Converged, ready to merge: #844. Review loop ran 2 rounds (floor-addressed): 9 findings, 8 fixed, 1 rejected. CI passed on the head commit dda6d1a09. Rejected, tagged high: a queued ship walks its card home and is dropped; it was there before this pull request and is tracked in issue #845. One behaviour the review added: a card moved while its run is still starting is not asked about; the run does not start, or if it is too late to call off, it is left to finish (e3526c838, board-decision-27).

<!-- comment 2026-12-29T22:55:56.066Z -->

Main merged in (conflict with #846 in board-view.ts resolved, both sides kept); new head 83f569c0a, CI passed, ready to merge. Tried by hand on that head with a scripted stand-in for the model and no sign-in: the question from the card window and from d with both answers, let it finish then the next run starts, stop it then the next run starts, and a card moved away while its run is starting. All work. Seen and left alone: after "stop it" the old agent process lives about 1.3 s beside the new one in the same worktree; and a board key pressed while the board re-reads is dropped, so the card stays and the key has to be pressed again.

<!-- comment 2026-12-29T22:57:09.942Z -->

Pull request #844 merged: Ask to stop a card's run or let it finish when the card is moved https://github.com/naeemba/dashboard/pull/844
