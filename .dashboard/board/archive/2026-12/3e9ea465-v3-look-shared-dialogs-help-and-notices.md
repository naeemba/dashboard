---
id: 3e9ea465-ba04-4f1f-ac08-6d3d042935e3
title: "v3 look: shared dialogs, help and notices"
column: Done
order: 811
priority: medium
milestone: v3
parent: null
branch: v3-look-shared-dialogs-help-and-notices
pullRequest: 819
assignee: Naeem Baghi
agent: terminal 7
createdAt: 2026-12-23T20:07:17.951Z
updatedAt: 2026-12-26T23:47:01.446Z
finishedAt: 2026-12-26T23:46:23.277Z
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

<!-- comment 2026-12-26T23:30:00.158Z -->

Pull request #819 opened: Shared dialogs, help and notices in the v3 look https://github.com/naeemba/dashboard/pull/819

<!-- comment 2026-12-26T23:30:19.812Z -->

Pull request #819 opened: Shared dialogs, help and notices in the v3 look https://github.com/naeemba/dashboard/pull/819

<!-- comment 2026-12-26T23:45:22.057Z -->

PR #819: converged, ready to merge. 1 review round, 2 low findings, both fixed (a comment in chrome.css, a line in docs/conventions/README.md); no design change. CI passed on the head commit. Worth knowing: in the v3 look a plain status bar notice gets the same red dot as a failure; the loop corrected the comment to say so and left the look alone.

<!-- comment 2026-12-26T23:46:23.093Z -->

Pull request #819 merged: Shared dialogs, help and notices in the v3 look https://github.com/naeemba/dashboard/pull/819

<!-- comment 2026-12-26T23:47:01.371Z -->

Pull request #819 merged: Shared dialogs, help and notices in the v3 look https://github.com/naeemba/dashboard/pull/819
