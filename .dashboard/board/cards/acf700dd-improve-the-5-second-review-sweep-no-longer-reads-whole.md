---
id: acf700dd-8a62-44ff-9bff-92bb6deaec42
title: "[Improve] The 5-second review sweep no longer reads whole boards of worktrees"
column: Ship
order: 5
priority: high
milestone: v3
parent: null
branch: improve-the-5-second-review-sweep-no-longer
assignee: Naeem Baghi
agent: terminal 7
createdAt: 2026-12-30T14:29:13.746Z
updatedAt: 2026-12-30T14:30:22.965Z
---

- Now: 19% of the main process's work is reading boards, and 77% of that is one sweep every 5 s. For one card's pull request number it reads the whole board in each worktree, and the project's board, each time. #849 and #850 fixed the re-parsing, but every sweep still looks at every card file of every board.
- Better: read only the one card's file in a worktree, and a project's board only when its folder changed.
- Done when: that holds, with before and after numbers in `docs/performance/history.md`.
- Order: "The app starts no review of its own" (3b0d72b0) later changes the same file, so this card merges first.
- Where: `run` in `src/main/ship/review-flow.ts`
- Found in: a 20-minute CPU recording of the installed app at v3.0.0-alpha.2 with real projects, on 2026-12-30. The main process was busy 8.9% of the time.
