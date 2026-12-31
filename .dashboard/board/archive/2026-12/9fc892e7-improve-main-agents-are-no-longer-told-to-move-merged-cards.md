---
id: 9fc892e7-faa9-4684-96e0-b2ea6b4bdeb5
title: "[Improve] Main agents are no longer told to move merged cards to Done"
column: Done
order: 855
priority: medium
milestone: v3
parent: null
branch: improve-main-agents-are-no-longer-told-to-m
pullRequest: 879
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T11:31:13.337Z
updatedAt: 2026-12-31T11:51:04.206Z
finishedAt: 2026-12-31T11:51:04.206Z
---

- Now: since #875 the app does nothing with a card when its pull request merges, unless a column has a pull request setting. But the instructions given to main still say that on a board without such a column main makes that move itself. So on a board nobody set up, a merged card can still land in Done.
- Better: with nothing set up, nothing happens. The person decided this. Example: a pull request merges on a board with no pull request columns, and its card stays where it is until the person moves it or asks main to.
- Keep: main may still move a card when the person asks, and a card with no branch is still moved by whoever works it.
- If we leave it: merged cards move on boards that were never set up for it.
- Where:
  - `src/main/workers/dispatch.ts`, `BOARD_INSTRUCTIONS`: "and main makes that move, such as into the finished column once the pull request has merged"
  - `src/main/agents/instructions/guides.ts`, the board guide: "Move only a card without one, or on a board that lacks the column it would go to"
  - `docs/board/README.md`: "main moves it once it has merged" (No column starts or moves anything for its name), "Main moves the merged ones" (Until a column has its setting)
  - `src/main/board/pull-request-column.ts`: the comment "main moves it as it always has"; check whether it still holds
- Done when: no instruction given to an agent tells it to move a card because its pull request merged, and the docs agree.
- Found in: the review of https://github.com/naeemba/dashboard/pull/875

<!-- comment 2026-12-31T11:32:46.971Z -->

Spec check: ready to build, nothing only the person can answer. No files changed. The quoted lines in dispatch.ts, guides.ts and docs/board/README.md are all there as the card says.

For the builder:
1. Opened and closed pull requests count too. The dispatch.ts sentence covers all three moves ("a column for one of these moves"), while Done when names only the merge. Cutting just "such as into the finished column..." still leaves "main makes that move", so main would go on moving merged cards. "With nothing set up, nothing happens" settles it: drop the whole clause, for all three.
2. Say the exception in both texts. Neither says today that main may move a card with a branch when the person asks. With the "lacks the column" part gone, the guide's "Move only a card without one" would make main refuse such a request. BOARD_INSTRUCTIONS also goes to workers, so name main in the exception there.
3. The comment in pull-request-column.ts is about a card with no branch, which the app never asks about. Not moving merged cards does not make it wrong. But "main moves it" is narrower than the rule the card keeps, "whoever works it". docs/board/README.md, The column follows the pull request, says the same ("A card with no branch, a research card, is never asked about; main moves it as before") and is not in the card's list: change both or neither.
4. No other instruction to move a card for its merge found in the guides, dispatch.ts, board-usage.ts, the MCP tool texts or the column run prompt. board-decision-39 already says a merged card stays.
5. No test holds this wording: a search of dispatch.test.ts for moves finds nothing.

<!-- comment 2026-12-31T11:32:51.007Z -->

Ship passed: The spec can be built as written and needs no answer from the person. Drop main's move for opened and closed pull requests as well as merged ones, and keep the exception for when the person asks in both texts; details are in the comment.

<!-- comment 2026-12-31T11:37:50.705Z -->

Built in 0ef480638, https://github.com/naeemba/dashboard/pull/879.
- BOARD_INSTRUCTIONS (dispatch.ts) and the board guide (guides.ts): on a board without a column set up for it, a card stays where it is when its pull request opens, merges or closes, and no agent moves it for that. Main may move a card when the person asks; a card with no branch is moved by whoever works it.
- docs/board/README.md (three places, the branchless one included), docs/board/history.md and the comment in pull-request-column.ts agree. The root README.md, not on the card, also said a shipped card's column follows its pull request; corrected.
- Tried: an agent with the new text, as main on a scratch board with no pull request columns, left the card on opened, merged and closed, moved a finished research card, and moved the merged card once asked.
- pnpm check passes: 9578 passed, 3 skipped. No test added: wording only. /simplify not run, for the same reason.
- Left out: nothing tells main to mention that a merged card still sits in Doing.
- The installed app needs a rebuild and restart to give out the new text.

<!-- comment 2026-12-31T11:37:55.174Z -->

Doing passed: No agent is told to move a card because its pull request opened, merged or closed, and the docs agree. pnpm check passes; pull request #879 is open.

<!-- comment 2026-12-31T11:38:06.017Z -->

Pull request #879 opened: [Improve] Stop telling agents to move cards for their pull requests https://github.com/naeemba/dashboard/pull/879

<!-- comment 2026-12-31T11:50:20.820Z -->

Review loop on https://github.com/naeemba/dashboard/pull/879: ready to merge.
- Fixed in 7a39ed9a5: docs/board/README.md, Agents and the board, still said the app moves a shipped card (Must fix); the new line in docs/board/history.md had no reason or decision id (Suggestion).
- Turned down by the review, not posted: the board guide says "Main may move a card" though main is its only reader. Taste; main can tell it means itself.
- The instruction texts needed no change, and no other instruction to move a card for its pull request was found.
- All 7 CI checks pass on 7a39ed9a5, no conflicts with main, both threads resolved, marked ready for review.
- No cards made, nothing for the person to decide. The installed app needs a rebuild and restart to give out the new text.

<!-- comment 2026-12-31T11:50:24.769Z -->

Review passed: Pull request #879 is ready to merge: the review found two docs wording problems, both fixed in 7a39ed9a5, and all CI checks pass.

<!-- comment 2026-12-31T11:51:04.206Z -->

Pull request #879 merged: [Improve] Stop telling agents to move cards for their pull requests https://github.com/naeemba/dashboard/pull/879
