---
id: 9a379b49-add2-4599-9824-132772b5f1f6
title: "[Improve] A ship and pr land fast-forward the checkout with merge.autoStash off"
column: Backlog
order: 140
priority: low
parent: null
createdAt: 2026-12-31T11:15:19.396Z
updatedAt: 2026-12-31T11:15:19.397Z
---

- Now: the board sync turns git's `merge.autoStash` off for its fast-forward of the checkout, but the fast-forward of a ship and of `pr land` (`fastForwardCheckout`) does not.
- Better: the shared words in `fastForwardWords` carry it, so every fast-forward of a checkout runs with `merge.autoStash=false`, as `updateCheckout` in `src/main/board/board-sync-git.ts` does.
- If we leave it: someone with `merge.autoStash=true` in their git config, whose checkout has an uncommitted comment on a card that the remote also commented on, can end with conflict markers in that card's file after a ship or a `pr land`, so the card no longer parses and is missing from the board. Seen by trying it on the board sync's own fast-forward with the flag removed; not tried on a ship or `pr land`.
- Where: `src/main/command/fast-forward-checkout.ts`
- Found in: https://github.com/naeemba/dashboard/pull/874 (its description lists this under Limits with no follow-up ticket)
