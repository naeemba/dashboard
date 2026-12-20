---
id: 99b304cb-d4df-4802-a76f-bfa70e41114b
title: Split main.ts along its seams before it takes more
column: Done
order: 337
priority: medium
parent: null
branch: split-main-ts-along-its-seams-before-it-tak
pullRequest: 411
createdAt: 2026-11-26T14:56:25.263Z
updatedAt: 2026-11-27T11:37:10.885Z
finishedAt: 2026-11-27T11:37:10.885Z
---

src/main/main.ts is at exactly 600 code lines after #408 (the file-size limit), so the next change that wires a port into it cannot land. Split along its natural seams (for example the ports each feature hands its actions, window/app lifecycle, IPC registration) into files named for what they are; no behaviour change, no file named main-part2. Start after #406, #407 and #408 merge, since they all touch main.ts.

<!-- comment 2026-11-27T11:26:25.959Z -->

Pull request #411 opened: Split main.ts along its seams before it takes more https://github.com/naeemba/dashboard/pull/411

<!-- comment 2026-11-27T11:36:52.535Z -->

Review loop: converged, ready to merge. 1 round (floor-addressed): 2 threads, both fixed in 1d55609c and 6fe93365 (review-flow.ts pointer now names slot-panes.ts; workerScreens/browser ports typed with Pick<ReturnType<...>>). 0 rejected, nothing open, no conflicts with main, CI green on the head commit. No change to the card's ask or design.

<!-- comment 2026-11-27T11:37:10.856Z -->

Pull request #411 merged: Split main.ts along its seams before it takes more https://github.com/naeemba/dashboard/pull/411
