---
id: 8d0d46ea-a04c-443b-b0fe-3ca8cf7e7723
title: "Browser: sign-in popups finish (Sign in with GitHub, SSO)"
column: Done
order: 16.487562189054728
priority: high
parent: null
branch: browser-sign-in-popups-finish-sign-in-with
pullRequest: 343
createdAt: 2026-11-20T14:26:49.367Z
updatedAt: 2026-11-20T14:56:20.621Z
finishedAt: 2026-11-20T14:56:20.621Z
---

Follow-up to #341 (browser mode). A page's window.open for a sign-in ("Sign in with GitHub", most SSO buttons) opens as a new tab with no window.opener, so a site that hands the sign-in back through the opener never finishes (docs/browser/README.md Open questions). Make the popup keep its opener: build the popup's view from the webContents Electron creates for window.open (setWindowOpenHandler with createWindow / overrideBrowserWindowOptions, or the WebContentsView equivalent), in the same partition, shown as a tab the user can see and close; when the site closes it (window.close), the tab goes. All through the browser actions (actions-rule-1); frameNavigation and browser-rule-1 unchanged. Test the decision parts; list the hand check (sign in with GitHub on a real site) in the PR. Move the item out of Open questions in docs/browser.

<!-- comment 2026-11-20T14:27:29.769Z -->

Runs alongside card fcd6c123 (dashboard browser command), which also changes src/main/actions/browser/ and browser-views.ts. Keep your change to the popup path; merge main in when the other lands.

<!-- comment 2026-11-20T14:36:11.846Z -->

Pull request #343 opened: Browser: sign-in popups finish (Sign in with GitHub, SSO) https://github.com/naeemba/dashboard/pull/343

<!-- comment 2026-11-20T14:55:06.404Z -->

PR #343 review loop: converged, ready to merge. 2 rounds (floor-addressed at low). Round 1 fixed 3 findings in b7b2f437: a popup that closes itself now hands the screen back to its opener (tab remembers its opener, browser.close takes it); bind comment names popup adoption; README says target=_blank gives up its opener. Round 2 fixed 1 low docs finding in d571dd35 (close rule in browser + actions README, hand check); final check accepted it. Nothing rejected or waiting on a person. CI 5/5 passed on head d571dd35. No conflict with main.

<!-- comment 2026-11-20T14:56:20.596Z -->

Pull request #343 merged: Browser: sign-in popups finish (Sign in with GitHub, SSO) https://github.com/naeemba/dashboard/pull/343
