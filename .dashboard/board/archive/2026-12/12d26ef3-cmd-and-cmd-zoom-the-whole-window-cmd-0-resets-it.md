---
id: 12d26ef3-bfe3-4c8a-8ca1-0692384fa3c7
title: Cmd+= and Cmd+- zoom the whole window, Cmd+0 resets it
column: Done
order: 535
priority: medium
parent: null
branch: cmd-and-cmd-zoom-the-whole-window-cmd-0-res
pullRequest: 630
createdAt: 2026-12-14T11:52:55.145Z
updatedAt: 2026-12-15T08:40:01.975Z
finishedAt: 2026-12-15T08:40:01.975Z
---

Today there is no window zoom: only Alt+F (zoom a pane to fill the page) and the font.size setting for terminals. Add keys that zoom the whole app (Electron webContents zoom factor): Cmd+= / Cmd+Plus in, Cmd+- out, Cmd+0 back to 100%; Ctrl on Linux/Windows. Each is a row in src/shared/keys/actions.ts (keys-rule-2: help, settings, which-key strip read it), named with its scope. Check what xterm and the chat screen do with these keys today so they don't clash or double-fire. Decide whether the zoom level persists across restarts (proposal: yes, a settings value). The decision of clamping/steps goes in a small module with a test (workflow-rule-2). Update docs/keys README and help.ts blurb.

<!-- comment 2026-12-15T08:40:01.933Z -->

Pull request #630 merged: Cmd+=, Cmd+- and Cmd+0 zoom the whole window, kept across restarts https://github.com/naeemba/dashboard/pull/630
