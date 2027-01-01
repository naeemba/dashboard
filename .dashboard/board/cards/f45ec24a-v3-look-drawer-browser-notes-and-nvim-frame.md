---
id: f45ec24a-a015-4249-84e8-f6361c248eaa
title: "v3 look: drawer, browser, notes and nvim frame"
column: Ship
order: 3
priority: low
milestone: v3
parent: null
branch: v3-look-drawer-browser-notes-and-nvim-frame
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-23T20:07:40.340Z
updatedAt: 2027-01-01T15:40:02.542Z
---

Move these screens onto the base parts and tokens from a8c7f3db (#744), behind `appearance.v3`. With the setting off they look exactly as today.

## Screens

- Drawer: Explorer, Files view, document and data viewers
- Browser view: address bar and tabs
- Notes, and the nvim view's frame

## Follow

- The approved mockup and Linear measurements: https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup
- Behaviour and keys stay as they are; this card changes the look only.
- Before and after screenshots in the PR, dark and light, from `scripts/performance/screenshot.mjs`.

<!-- comment 2026-12-31T15:22:50.714Z -->

Decided by the person on 2026-12-31: the new look is always on, with no setting, and the old look is dropped (card d9a14654). The parts of this card about `appearance.v3` and about the switch being off no longer hold: build only the new look, with no old drawing beside it and no check that the old one is unchanged. Start this card after d9a14654 is merged.
