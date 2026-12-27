# Errors: history

One line per merged change: date and why.

- 2026-09-21 #60 — A failed worktree read no longer truncates worktrees.json on
  launch (errors-decision-2)
- 2026-09-22 #61 — Contain a failure so one broken part cannot take the app with
  it (errors-decision-3)
- 2026-11-01 #149 — An IPC refusal is answered as a value, not thrown behind
  Electron's prefix (errors-rule-2)
- 2026-11-09 #248 — The bar's log line and a throwing IPC handler log the
  error's stack (errors-decision-4)
- 2026-11-09 #252 — Status-bar messages fade, every notice and error is logged,
  an error notifies while away (errors-decision-5)
- 2026-11-09 #274 — eslint refuses `String(error)` outside the failure files;
  the board view prints through `failureText` (errors-rule-1)
- 2026-11-29 — Seven pane and browser actions each wrote `no pane was given` out, two wrote
  `no tab was named`, and card.follow its own `no card with id`, so a change to one left the other
  doors saying the old sentence; `PANE_ID` in session-cli.ts was a second test of a pane id beside
  the actions' own. They now read `NO_PANE` and `paneIdInput` (actions/input.ts), `isPaneId` and
  `isCommandPaneId` (terminals.ts), `NO_TAB_NAMED` (target.ts) and `findCard`, and a test fails a
  second copy of either sentence or of the pane-id pattern
- 2026-11-29 — The drawer's resume, the browser and `session` commands, the session
  actions, main's session and channels and a pane's editor socket each checked a page's
  project folder by hand and refused it in its own words (`That project is closed`, `the
  page has no project to rewind`, `that page is not open`), and /resume answered an
  output, not a refusal. They now ask `pageFolder` and say `NO_PROJECT_FOLDER`
  (projects/page-folder.ts), each keeping its own fallback, and a test fails a new reader
  of the folder that decides by it (errors-rule-1)
- 2026-12-25 — A message held while the app starts reaches the bar: it was sent
  as the page finished loading, when `isLoading()` is still true, so the sender
  refused it and it was dropped. A `.env` that would not load, or a login shell
  without node, was said in the log at most
- 2026-12-25 — The update line no longer covers an error on the bar; it waits
  until the error goes (errors-decision-6)
- 2026-12-25 — A held line rewritten by its owner stays under a newer message, since the update's
  download now rewrites it with each figure and would cover a failure within seconds
- 2026-12-27 — The box of a launch that stops is shown on Linux too, where it was only printed to
  the terminal (errors-decision-7)
