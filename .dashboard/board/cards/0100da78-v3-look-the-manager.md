---
id: 0100da78-d85e-47cc-9246-f9a42fe85397
title: "v3 look: the manager"
column: Ship
order: 1
priority: medium
milestone: v3
parent: null
branch: v3-look-the-manager
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-23T20:07:32.861Z
updatedAt: 2027-01-01T14:22:43.601Z
---

Move these screens onto the base parts and tokens from a8c7f3db (#744), behind `appearance.v3`. With the setting off they look exactly as today.

## Screens

- Overview: needs-you list, projects, cards, preview
- Log, queues and feedback
- Pages, with their charts
- Markets, the foot line and usage

## Follow

- The approved mockup and Linear measurements: https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup
- Behaviour and keys stay as they are; this card changes the look only.
- Before and after screenshots in the PR, dark and light, from `scripts/performance/screenshot.mjs`.

<!-- comment 2026-12-31T15:22:43.154Z -->

Decided by the person on 2026-12-31: the new look is always on, with no setting, and the old look is dropped (card d9a14654). The parts of this card about `appearance.v3` and about the switch being off no longer hold: build only the new look, with no old drawing beside it and no check that the old one is unchanged. Start this card after d9a14654 is merged.
