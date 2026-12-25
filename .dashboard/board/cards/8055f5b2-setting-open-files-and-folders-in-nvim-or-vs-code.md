---
id: 8055f5b2-cb37-4ca3-89da-0f4b8f1fb5a7
title: "Setting: open files and folders in nvim or VS Code"
column: Doing
order: 0
priority: medium
parent: null
branch: setting-open-files-and-folders-in-nvim-or-v
assignee: benyamin chehrazi
agent: terminal 3
createdAt: 2026-12-25T20:56:43.554Z
updatedAt: 2026-12-25T20:56:55.050Z
---

Benyamin: in Files, clicking the project folder opens it in nvim. He wants that optional now that VS Code can be opened (#781/#786, src/main/drawer/open-code.ts). Add a setting (Explorer or Files section in Settings, a row the arrows walk) choosing the editor: nvim (default, as today) or VS Code. Everywhere a click or Enter opens a file or folder in nvim, it follows the setting: the Files view's folder and file opening, the diff's Edit row, Explorer. Find each such door. With VS Code chosen but no code command, or in a remote window, fall back to nvim and say why once. If the editor feature (nvim) is turned off, VS Code is the only choice. Docs, help blurb if keys or screens change.
