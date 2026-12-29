---
id: ab3fecba-441f-42c4-b509-1089cfe85b41
title: The app asks you when an agent has a question or a card keeps failing
column: Done
order: 828
priority: high
milestone: v3/column workflows
parent: null
branch: the-app-asks-you-when-an-agent-has-a-questi
pullRequest: 842
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-29T11:52:40.524Z
updatedAt: 2026-12-29T20:19:56.699Z
finishedAt: 2026-12-29T20:19:56.699Z
---

An agent can end with a question, which you answer and it goes on. A card that fails twice in a column, or keeps coming back to it, stops and waits for you.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 12. **Question** leaves the card where it is and shows the question in what needs you. The answer goes to the same agent, which goes on.
- 14. The app asks you instead of moving the card on its second fail in the same column, showing both reasons, and before its seventh run in the same column. A pass in that column, or your moving the card, starts both counts again.

## Not included

- Showing the run on the card itself: the next card.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

454d6d24-fd99-464b-b7ec-db2e666d30f0 (An instruction you have not seen is shown to you before it runs)

<!-- comment 2026-12-29T18:21:26.892Z -->

Two things to take along. (1) The dialog that shows an unseen instruction (#841) was tried on screen before its review fixes, not after: in your test copy of the app, look at it once with a long text (scrolling, Enter only after the end was on screen, a held Enter does nothing). (2) From #839: when a person types to a run's agent and it then stops without a result, the app does not ask it for one and the card waits. Requirement 13 (an agent that stops without a result is asked once, then the run has ended and the app says so) should hold there too. Test copies never get the person's sign-in.

<!-- comment 2026-12-29T19:01:53.545Z -->

Pull request #842 opened: feat(board): ask the person when an agent asks or a card keeps failing https://github.com/naeemba/dashboard/pull/842

<!-- comment 2026-12-29T20:18:06.381Z -->

Review of #842 converged, ready to merge. 4 rounds, 12 findings fixed, 0 rejected, nothing open; CI passed on f29e7a716. To confirm when merging: the pull request changes requirement 14 of the spec. A pass in a column clears its fails but still counts toward the six runs; this card says a pass starts both counts again. That was in the pull request before the review. The review's fixes were not tried in a test copy of the app, only by tests.

<!-- comment 2026-12-29T20:19:56.457Z -->

Pull request #842 merged: feat(board): ask the person when an agent asks or a card keeps failing https://github.com/naeemba/dashboard/pull/842
