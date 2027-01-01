---
id: 949dc491-8812-43b6-8f8e-059d120f2933
title: "v3 look: the board and its filter dialog"
column: Ship
order: 0
priority: high
milestone: v3
parent: null
branch: v3-look-the-board-and-its-filter-dialog
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-23T20:07:02.350Z
updatedAt: 2027-01-01T13:07:08.060Z
---

Move these screens onto the base parts and tokens from a8c7f3db (#744), behind `appearance.v3`. With the setting off they look exactly as today.

## Screens

- Columns, cards, toolbar, milestone row
- Board filter dialog

## Follow

- The approved mockup and Linear measurements: https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup
- Behaviour and keys stay as they are; this card changes the look only.
- Before and after screenshots in the PR, dark and light, from `scripts/performance/screenshot.mjs`.

<!-- comment 2026-12-31T15:22:35.519Z -->

Decided by the person on 2026-12-31: the new look is always on, with no setting, and the old look is dropped (card d9a14654). The parts of this card about `appearance.v3` and about the switch being off no longer hold: build only the new look, with no old drawing beside it and no check that the old one is unchanged. Start this card after d9a14654 is merged.
