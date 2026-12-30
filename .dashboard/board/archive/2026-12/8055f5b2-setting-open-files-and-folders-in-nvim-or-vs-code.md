---
id: 8055f5b2-cb37-4ca3-89da-0f4b8f1fb5a7
title: "Setting: open files and folders in nvim or VS Code"
column: Done
order: 817
priority: medium
parent: null
branch: setting-open-files-and-folders-in-nvim-or-v
pullRequest: 818
assignee: benyamin chehrazi
agent: terminal 3
createdAt: 2026-12-25T20:56:43.554Z
updatedAt: 2026-12-30T13:25:33.689Z
finishedAt: 2026-12-28T15:24:16.673Z
---

Benyamin: in Files, clicking the project folder opens it in nvim. He wants that optional now that VS Code can be opened (#781/#786, src/main/drawer/open-code.ts). Add a setting (Explorer or Files section in Settings, a row the arrows walk) choosing the editor: nvim (default, as today) or VS Code. Everywhere a click or Enter opens a file or folder in nvim, it follows the setting: the Files view's folder and file opening, the diff's Edit row, Explorer. Find each such door. With VS Code chosen but no code command, or in a remote window, fall back to nvim and say why once. If the editor feature (nvim) is turned off, VS Code is the only choice. Docs, help blurb if keys or screens change.

<!-- comment 2026-12-25T20:58:12.686Z -->

Stopped before writing code: #786 and #788 are both open, green and unmerged, and both rewrite the files this needs.

Overlap
- #786 moves the diff's Edit row out of the Files view into its new changes panel (diff-panel.ts, diff-stack.ts, diff-rows.ts) and adds one shared `openCode` door in file-doors.ts, which this ticket would reuse.
- #788 changes the nvim door itself (file-link-open.ts, pane-openers.ts: with nvim off, the file opens in the Files view), hides the Files view's Edit row when nvim is off, and is what puts the nvim toggle in Settings. "nvim off means VS Code is the only choice" has to replace that behaviour.
- The two also conflict with each other: `git merge-tree` reports file-doors.ts, files-view.ts and features.ts.

Question for Benyamin
- I found nothing on main that opens a folder in nvim. A click on a folder in Explorer folds it, and findPaneFile (file-open.ts) only accepts regular files. Which click did he mean by "clicking the project folder opens it in nvim"?

Doors to nvim found on main, all through renderer.ts openFileLink (fileLinkOpener) and the `file:open` channel
- a file path clicked in a pane, and the file-hints key
- the Edit row of a file, data file or diff in the Files view (page.ts `edit`)
- Explorer has none: Enter opens the Files view, Alt+V opens VS Code
- Ctrl+G (prompt) and the scrollback key also hand text to nvim. They are not project files and the prompt is read back from nvim, so the plan leaves them on nvim.

Plan once both are merged
- One setting, `editor: nvim | code`, default nvim, as a row in Settings.
- Decide it in the one shared door (`file:open` in main, where the path is resolved and hasCode is known), not in each caller.
- Code chosen but no `code` command, or a remote window: open nvim and say why once. nvim off: always VS Code.
- Tests on that decision and the settings parse; docs for drawer, nvim and settings; help blurbs that say nvim.

<!-- comment 2026-12-25T21:03:45.220Z -->

Benyamin's answer: everywhere a file opens in nvim, the setting can choose VS Code instead. That covers the diff's Edit row, terminal path clicks, Explorer and Files. No new folder-click behaviour is needed. Ctrl+G and scrollback stay nvim. Build after #786 and #788 merge.

<!-- comment 2026-12-26T21:25:58.308Z -->

Pull request #818 opened: settings: open files in nvim or VS Code, from every door https://github.com/naeemba/dashboard/pull/818

<!-- comment 2026-12-26T21:26:07.936Z -->

Pull request #818 opened: settings: open files in nvim or VS Code, from every door https://github.com/naeemba/dashboard/pull/818

<!-- comment 2026-12-26T22:01:07.100Z -->

Benyamin 2026-12-27: Explorer/quick open/Claude links follow the setting too (as built). Project folder: keep as built (Open in VS Code row + terminal folder paths), no new click.

<!-- comment 2026-12-26T23:23:10.003Z -->

Agreed: a review loop on #818 once #786 has merged, then merge it if the loop is clean. The branch already contains all of #786.

<!-- comment 2026-12-27T00:05:51.672Z -->

From the review of #821 (settings screen look): #818 adds an 'Open files in' row that picks nvim or VS Code. Whichever of #818 and #821 merges second must give that row its own control in controlOf (settings-rows.ts). Otherwise the v3 look draws it as a switch that stays off and names neither editor.

<!-- comment 2026-12-27T00:35:14.897Z -->

#825 (settings.json that does not read, with a schema) ties every setting to a line in settings-schema.ts by a test. Whichever of #818 and #825 merges second needs that line for the editor setting.

<!-- comment 2026-12-28T15:24:16.513Z -->

Pull request #818 merged: settings: open files in nvim or VS Code, from every door https://github.com/naeemba/dashboard/pull/818

<!-- comment 2026-12-30T13:25:33.560Z -->

Pull request #818 merged: settings: open files in nvim or VS Code, from every door https://github.com/naeemba/dashboard/pull/818
