---
id: 73e5c9e9-5f98-44b2-8034-8c1483d110a7
title: "[Improve] Bringing the checkout up to date with the remote no longer holds the app still"
column: Ship
order: 0
priority: high
milestone: v3
parent: null
branch: improve-bringing-the-checkout-up-to-date-wi
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T09:51:39.155Z
updatedAt: 2026-12-31T09:52:04.260Z
---

- Now: when the board syncs, bringing the checkout up to date with the remote stops the app. `updateCheckout` was in three of the six longest freezes of the main process: 0.35, 0.29 and 0.28 s, and in another of 0.22 s. About half of each is `git restore`, `git clean` and the fast-forward, run through `gitNow` (synchronous). The rest is reading, merging and writing the board.
- Better: the same update runs without holding the main process, so typing and drawing go on during it.
- Keep:
  - No save is lost. The comment above `updateCheckout` says why it is synchronous: no save from the screen may land between putting the board's files back to HEAD and laying the checkout's own edits over the new one. A solution that awaits git must still never lose such a save.
  - Think of a write by the `board` command in the middle too: it is another process.
  - A fast-forward that fails puts the board back as it was.
- Done when:
  - No step of the update holds main for over 0.05 s on a board of about 860 cards, measured before and after with a repeatable script or the existing `scripts/performance` tools.
  - A save made during the update is kept, with a test that saves in the middle.
- If we leave it: the app stops for 0.2 to 0.35 s when a sync brings the checkout up to date.
- Where: `src/main/board/board-sync-git.ts` (`updateCheckout`)
- Found in: a one-hour recording of real use at v3 alpha 3, on 2026-12-31. Related, both done: 01357c34 (#866) and b5c421be (#867), which left this fast-forward in main.
