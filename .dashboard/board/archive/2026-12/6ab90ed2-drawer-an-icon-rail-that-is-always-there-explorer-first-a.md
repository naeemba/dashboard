---
id: 6ab90ed2-67ab-414a-8b1a-e489fb63893d
title: "Drawer: an icon rail that is always there, Explorer first; a click shows or hides that tool's content"
column: Done
order: 730
priority: high
parent: null
branch: drawer-an-icon-rail-that-is-always-there-ex
pullRequest: 728
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-22T21:49:44.394Z
updatedAt: 2026-12-23T00:18:47.818Z
finishedAt: 2026-12-23T00:18:47.818Z
---

User, 2026-12-23: "I want the explorer to be on top of the other items, I want this part of the drawer to be always there, and only the content of each one will hide/show when you click it, when it is set to hide, it should go to icon only."

Today the drawer (src/renderer/drawer/drawer-view.ts) takes no room while closed, and its tool strip (Sessions, Explorer, Memory) shows only while it is open.

Want:
1. The tool strip is a narrow icon rail on the left edge of every page, always shown: Explorer at the top, then Sessions, then Memory.
2. A click or a tool's key shows that tool's panel beside the rail; on the tool already showing, it hides the panel and leaves the rail (drawerToggle's open/switch/close now means the panel). The drawer key does the same for the last tool.
3. Panes are fitted again when the panel shows or hides.
4. The resizable width (#704) applies to the panel only.
5. Keys reach each tool as now; help.ts blurb updated.
Docs: docs/drawer README and a decision entry.

<!-- comment 2026-12-22T23:54:14.782Z -->

Todo card 3e3dadd0 (main on the left of every project view) is not started. When it lands, the rail stays the leftmost strip, outside main: rail, then main, then the views. Keep that order possible.

<!-- comment 2026-12-23T00:02:49.184Z -->

Pull request #728 opened: Keep the drawer's tool rail on every page, Explorer first https://github.com/naeemba/dashboard/pull/728

<!-- comment 2026-12-23T00:15:54.465Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed 5 threads (the rail kept the last tool lit after its panel hid; help blurb; drawer-width comments; rail width derived in CSS; a test that restated DRAWER_TOOLS), round 2 found nothing new. CI passed on the head commit. Nothing left open.

<!-- comment 2026-12-23T00:18:47.663Z -->

Pull request #728 merged: Keep the drawer's tool rail on every page, Explorer first https://github.com/naeemba/dashboard/pull/728
