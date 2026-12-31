---
id: 9fc892e7-faa9-4684-96e0-b2ea6b4bdeb5
title: "[Improve] Main agents are no longer told to move merged cards to Done"
column: Ship
order: 0
priority: medium
milestone: v3
parent: null
branch: improve-main-agents-are-no-longer-told-to-m
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T11:31:13.337Z
updatedAt: 2026-12-31T11:31:57.806Z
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
