---
id: 3e9ea465-ba04-4f1f-ac08-6d3d042935e3
title: "v3 look: shared dialogs, help and notices"
column: Doing
order: 2
priority: medium
milestone: v3
parent: null
branch: v3-look-shared-dialogs-help-and-notices
assignee: Naeem Baghi
agent: terminal 7
createdAt: 2026-12-23T20:07:17.951Z
updatedAt: 2026-12-26T23:16:37.604Z
---

Move these screens onto the base parts and tokens from a8c7f3db (#744), behind `appearance.v3`. With the setting off they look exactly as today.

## Screens

- Confirm, prompt, search lists, project picker, quick open
- Help dialog and which-key panel
- Notices, status bar errors, updates and What's new
- Worktree list, ship dialogs, remote host connect dialog

## Follow

- The approved mockup and Linear measurements: https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup
- Behaviour and keys stay as they are; this card changes the look only.
- Before and after screenshots in the PR, dark and light, from `scripts/performance/screenshot.mjs`.
