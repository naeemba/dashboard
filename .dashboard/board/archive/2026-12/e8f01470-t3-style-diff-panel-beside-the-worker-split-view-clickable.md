---
id: e8f01470-869c-447e-9d44-2a4611d2b8fa
title: "T3-style diff panel beside the worker: split view, clickable file list, comments"
column: Done
order: 814
priority: medium
parent: null
branch: t3-style-diff-panel-beside-the-worker-split
pullRequest: 786
assignee: benyamin chehrazi
agent: terminal 4
createdAt: 2026-12-25T17:57:34.162Z
updatedAt: 2026-12-27T00:24:59.702Z
finishedAt: 2026-12-27T00:24:22.097Z
---

Benyamin: 'make it like t3 for me'. He can't work with the current flow, where Explorer opens a changed file's diff in a Files tab, one column, driven by keys (#781, drawer-decision-14). He chose three things from T3 Code's diff panel (github.com/pingdotgg/t3code, MIT; read its diff panel for reference, copy no code or look):

1. Panel beside the worker: a worker's diff (its worktree's branch against base) opens in a panel to the right of that worker's pane on the project page, so he reads the diff and talks to the worker side by side. It has a key to open and close it and is resizable, like the drawer and the Cmd+J panel.
2. Split view toggle: old and new code side by side, with a toggle back to unified. The choice is remembered.
3. Mouse-first file list: a list of the changed files at the top of the panel with A/M/D and +/− counts. Clicking a file jumps to its diff. Hovering a line shows a + to comment. Every action still has a key too (conventions-rule-1).

Reuse #781's code for changes, diff rows, comments and send-to-agent (src/renderer/drawer/diff-*.ts, explorer-changes.ts, src/main/drawer/changes-ipc.ts). Don't rebuild them. Explorer's existing rows can open the new panel instead of a Files tab. Also note: he says Alt+V (open in VS Code) doesn't work for him. Check it in the app while there and fix it if it's broken. Docs, help blurb and decisions in the same PR. Not wanted: per-turn diffs.

<!-- comment 2026-12-25T18:27:27.019Z -->

Alt+V, checked in a demo copy of the app: opening VS Code works, the key was the problem. It was heard only while Explorer's filter had the keyboard. In a diff it did nothing (the key there was a bare O), in a terminal pane it types ^[v, and on a Claude screen it is the summary view's key. The change makes it open VS Code from the changes panel and the Files view too. On a Claude screen it stays the summary key.

<!-- comment 2026-12-25T18:48:19.329Z -->

Pull request #786 opened: A branch's changes in a panel beside the worker, split or unified https://github.com/naeemba/dashboard/pull/786

<!-- comment 2026-12-25T18:49:14.740Z -->

Pull request #786 opened: A branch's changes in a panel beside the worker, split or unified https://github.com/naeemba/dashboard/pull/786

<!-- comment 2026-12-27T00:24:21.937Z -->

Pull request #786 merged: A branch's changes in a panel beside the worker, split or unified https://github.com/naeemba/dashboard/pull/786

<!-- comment 2026-12-27T00:24:59.616Z -->

Pull request #786 merged: A branch's changes in a panel beside the worker, split or unified https://github.com/naeemba/dashboard/pull/786
