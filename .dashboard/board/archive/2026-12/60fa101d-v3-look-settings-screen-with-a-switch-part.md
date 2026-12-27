---
id: 60fa101d-32ae-4eb3-a198-5d20b5e6af1f
title: "v3 look: settings screen, with a switch part"
column: Done
order: 812
priority: medium
milestone: v3
parent: null
branch: v3-look-settings-screen-with-a-switch-part
pullRequest: 821
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-23T20:07:10.122Z
updatedAt: 2026-12-27T00:10:23.474Z
finishedAt: 2026-12-27T00:10:01.254Z
---

Move these screens onto the base parts and tokens from a8c7f3db (#744), behind `appearance.v3`. With the setting off they look exactly as today.

## Screens

- Settings screen
- A switch, a new base part a8c7f3db did not include

## Follow

- The approved mockup and Linear measurements: https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup
- Behaviour and keys stay as they are; this card changes the look only.
- Before and after screenshots in the PR, dark and light, from `scripts/performance/screenshot.mjs`.

<!-- comment 2026-12-25T21:58:24.486Z -->

The welcome screen (99f36655) makes the switch, the choice row and the group box as base parts: use those.

<!-- comment 2026-12-26T23:35:59.378Z -->

Pull request #821 opened: Settings: draw the screen in the v3 look behind appearance.v3 https://github.com/naeemba/dashboard/pull/821

<!-- comment 2026-12-27T00:05:19.749Z -->

Converged, ready to merge: #821 at d1feecded, CI green. 2 review rounds, 7 findings addressed, 0 rejected. After the loop, main (the shared dialogs change) was merged in to resolve a conflict in dialogs-v3.css; that merge had no review round, but pnpm check passed and the settings screen and its lists were looked at in dark and light. One low thread, about the description, is fixed but still unresolved on GitHub. Whichever of #821 and #818 merges second must give the 'Open files in' row a control in controlOf.

<!-- comment 2026-12-27T00:10:01.177Z -->

Pull request #821 merged: Settings: draw the screen in the v3 look behind appearance.v3 https://github.com/naeemba/dashboard/pull/821

<!-- comment 2026-12-27T00:10:23.279Z -->

Pull request #821 merged: Settings: draw the screen in the v3 look behind appearance.v3 https://github.com/naeemba/dashboard/pull/821
