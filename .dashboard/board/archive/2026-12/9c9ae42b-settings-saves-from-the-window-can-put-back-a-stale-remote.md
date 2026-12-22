---
id: 9c9ae42b-4dac-4bf5-97c4-1d55b67723ac
title: Settings saves from the window can put back a stale --remote host
column: Done
order: 706
priority: low
parent: null
branch: settings-saves-from-the-window-can-put-back
pullRequest: 666
createdAt: 2026-12-14T12:57:50.850Z
updatedAt: 2026-12-19T20:57:20.318Z
finishedAt: 2026-12-19T20:57:20.318Z
---

keepSettings (renderer.ts) saves the renderer's whole settings copy; main changes settings on a --remote join (remote-ipc.ts) without telling the renderer, so the next save from the window (settings screen, or since #630 one zoom keypress) puts the old remote back. Example: launch --remote to host B, press Cmd+=, the connect dialog later offers A. Issue: https://github.com/naeemba/dashboard/issues/633 Review: https://github.com/naeemba/dashboard/pull/630#pullrequestreview-6330975257

<!-- comment 2026-12-19T20:35:33.435Z -->

Pull request #666 opened: Tell the window about settings main saves on its own https://github.com/naeemba/dashboard/pull/666

<!-- comment 2026-12-19T20:57:10.990Z -->

Review loop: converged, ready to merge. 1 round; 2 docs-only nits addressed (bd8ccd61b README wording on main's own saves, 5cfb05f14 actions README documents the push to the window). Nothing rejected, nothing open, no conflicts with main. CI green on the head commit.

<!-- comment 2026-12-19T20:57:20.277Z -->

Pull request #666 merged: Tell the window about settings main saves on its own https://github.com/naeemba/dashboard/pull/666
