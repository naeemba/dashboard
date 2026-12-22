---
id: 94b3e6d4-928a-46e6-81eb-5305ac4b6e01
title: Stall warning ignores a worker waiting on its own background work, and lost background notices
column: Done
order: 16.6318407960199
priority: high
parent: null
branch: stall-warning-ignores-a-worker-waiting-on-i
pullRequest: 436
createdAt: 2026-11-28T02:36:14.719Z
updatedAt: 2026-11-28T12:05:58.082Z
finishedAt: 2026-11-28T12:05:58.082Z
---

Rescoped by the night retro 2026-11-28 (the 'lost background notices' premise was wrong: all 11 background waits woke on their own; the sessions were frozen machine-wide). Wanted, in src/main/workers/stall.ts and its notices: (1) a worker paused on its own background work (a review loop run as a background workflow, a long check) is not called stalled, up to PAUSE_CEILING_MS; (2) a warning names the tool call still in flight when there is one ('Bash has been running 31 min: <description>'), so main can tell stuck from slow: kamandsystem's main released a working pane at 23:05 on a bare 'no sign of life' and the replacement redid its work; (3) when every session (workers and mains) goes silent at once, one notice says 'nothing on the machine has answered since HH:MM' instead of one warning per pane, and the per-pane warnings are held until something answers again (four were delivered at once at 02:35:48).

<!-- comment 2026-11-28T11:12:57.636Z -->

Pull request #436 opened: Name the tool call a stalled worker is in, and tell a silent machine once https://github.com/naeemba/dashboard/pull/436

<!-- comment 2026-11-28T12:04:34.355Z -->

Review loop: converged, ready to merge (floor-addressed at low, 4 rounds, 8 findings addressed, 0 rejected; commits 16e825db fc33c7e8 8e1ac014 36b88b02). CI passed on the head commit. One low thread (stall.ts:74, the clamp in later is dead now that sign() catches up first) was handled by the last fix pass, and no re-review followed it. No change to what the card asked for.

<!-- comment 2026-11-28T12:05:58.050Z -->

Pull request #436 merged: Name the tool call a stalled worker is in, and tell a silent machine once https://github.com/naeemba/dashboard/pull/436
