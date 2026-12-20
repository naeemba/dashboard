---
id: 94d7754a-5334-450a-beae-69981d6b1e53
title: Browser has a back button beside the address bar
column: Done
order: 473
priority: medium
parent: null
branch: browser-has-a-back-button-beside-the-addres
pullRequest: 559
createdAt: 2026-12-06T11:39:20.969Z
updatedAt: 2026-12-06T12:35:37.221Z
finishedAt: 2026-12-06T12:35:37.221Z
---

User ask (2026-12-06): a back button in the project browser. Back already exists as a key (browser-back: Alt+Left, Ctrl+[ on mac; browser-views.ts navigationHistory.goBack) but there is nothing to click. Add a back button (and forward, reload if they fit the same strip without clutter) at the left of the browser's address bar, disabled when the tab has no history to go back to, with the key in its tooltip. It is a mouse door to the existing browser-back action, not a new action: same handler, no new key. Match the app's style under the default theme and Catppuccin Mocha; screenshot both on an orphan branch for the PR (not binaries in the repo). Update the browser's help blurb if it changes.

<!-- comment 2026-12-06T12:06:35.569Z -->

Pull request #559 opened: Browser: back, forward and reload buttons beside the address bar https://github.com/naeemba/dashboard/pull/559

<!-- comment 2026-12-06T12:34:05.105Z -->

Review loop converged, ready to merge. 1 round, 3 nits fixed (navigated param can't carry an id; header comment rewrapped; 'too' restored in browser blurb). Nothing open, CI green on head.

<!-- comment 2026-12-06T12:35:37.153Z -->

Pull request #559 merged: Browser: back, forward and reload buttons beside the address bar https://github.com/naeemba/dashboard/pull/559
