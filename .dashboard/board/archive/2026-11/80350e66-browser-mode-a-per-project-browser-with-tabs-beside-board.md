---
id: 80350e66-1917-47b3-99b3-30381c27bf1e
title: "Browser mode: a per-project browser with tabs, beside board and nvim"
column: Done
order: 16.48258706467662
priority: high
parent: null
branch: browser-mode-a-per-project-browser-with-tab
pullRequest: 341
createdAt: 2026-11-20T12:01:37.603Z
updatedAt: 2026-11-20T14:27:19.283Z
finishedAt: 2026-11-20T14:27:19.283Z
---

User decision 2026-11-20: build the embedded browser. Design and risks are in research card 3826c4ab's comment; read it first.
- A new project mode, browser, beside board, nvim and notes: a row in PROJECT_MODES and ACTIONS, a view in page.ts, branches in focusMode and modeLabel, a name and blurb in help.ts (keys-rule-1, keys-rule-2).
- Electron WebContentsView, one per tab, with a session partition per project (persist:browser-<project>), so logins stay in their project.
- Tabs: a keyboard-first tab row (open, close, switch, address bar row; conventions-rule-1: a click moves the selection then does what Enter does). Each tab records who holds it: the user, or a pane id once an agent claims it (claiming comes in the next card; leave the field and show it in the row).
- Resizing: the view follows the page's layout bounds on window resize, drawer and mode changes, and is hidden when the mode is not shown.
- Navigation: window-navigation.ts frameNavigation must know a browser view's contents, so its loads stay inside it while the app window stays locked (today a view's first load would go to the system browser, window-navigation.ts:16-18, app-window.ts:32-55). Tests for both sides.
- Overlays: a native view draws over all HTML. Make one place every overlay goes through (help, picker, which-key, confirm, notices) hide or shrink the view while it is open, with a test, so a future overlay cannot forget.
- No agent control here; that is the next card.
Docs: a docs/browser feature folder (README, hard-rules, decisions, history). The view behaviour is checked by hand by the user; list what to check in the PR.

<!-- comment 2026-11-20T12:02:44.130Z -->

User requirement: engineer it properly, everything through actions (actions-rule-1; read docs/actions first). Every change of browser state is an action in src/main/actions/browser/ built with action() like the others: tab open, close, switch, navigate, back/reload, claim, release, revoke, resize/reset, and view show/hide/bounds. Every door calls those actions and nothing else: IPC handlers from the renderer, keys, the dashboard browser command's answers, and the sweeps that release a finished pane's tabs. No door touches a WebContentsView or webContents directly. Refusals are values ({ refused }, errors-rule-2) with the predicate exported where it is decided (errors-rule-1). Reads (read, screenshot, snapshot, console, network, tabs) may be queries, but go through one browser module, never a door's own code. bypasses.test.ts must not gain a count; add tests per action.

<!-- comment 2026-11-20T13:41:19.201Z -->

Pull request #341 opened: Browser mode: a per-project browser with tabs https://github.com/naeemba/dashboard/pull/341

<!-- comment 2026-11-20T14:24:32.417Z -->

PR #341 review loop converged in 4 rounds, ready to merge. 18 findings fixed in 32f30a12, 35c8d8eb, c0be80dc. 1 rejected: the browser.css [hidden] rules stay because hidden-rule.test.ts requires them. CI passed 5/5 on head c0be80dc. No conflicts with main. Scope change: the sign-in popup and same-path sign-ins moved to open questions in the docs.

<!-- comment 2026-11-20T14:27:19.245Z -->

Pull request #341 merged: Browser mode: a per-project browser with tabs https://github.com/naeemba/dashboard/pull/341
