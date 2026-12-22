---
id: 72d85859-08b9-4194-9eed-ba53eea3dd94
title: Alt+F toggles fast mode instead of zooming the pane from any Claude screen
column: Done
order: 722
priority: high
parent: null
branch: alt-f-toggles-fast-mode-instead-of-zooming
pullRequest: 719
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-21T14:07:16.383Z
updatedAt: 2026-12-22T13:09:29.947Z
finishedAt: 2026-12-22T13:08:54.653Z
---

**[high]** [out-of-scope] Alt+F, the pane zoom, no longer zooms any pane from the keyboard, for the same reason this PR fixes Alt+J/K. `terminal-zoom` (`src/shared/keys/pane-layout-actions.ts:12`) and `claude-fast` (`src/shared/keys/actions.ts:699`) both ship on Alt+F, `chatShadow` hands a shared key to the Claude screen whenever one has the keyboard, and main and every worker are Claude screens.

What happens: you press Alt+F in main to have it fill the page. The pane stays the size it was and fast mode toggles instead, so main's next turns run in fast mode until you notice and press it again. No key zooms a pane from a Claude screen, against the keyboard-first rule (conventions-rule-1).

`src/shared/keys/actions.ts:696` still says "Alt+F zooms a pane only on the terminals screen", which held while panes were shells; this section, added here, now documents the shadow as intended. It predates this change, so it is not this PR's fix: give one of the two a key that is not shared, as this PR does for the selection.


Issue: https://github.com/naeemba/dashboard/issues/688
Review: https://github.com/naeemba/dashboard/pull/687#discussion_r5002362353

<!-- comment 2026-12-22T12:53:25.939Z -->

Pull request #719 opened: Leave Alt+F to the pane zoom on a Claude screen; fast mode is Alt+Shift+F https://github.com/naeemba/dashboard/pull/719

<!-- comment 2026-12-22T12:53:49.586Z -->

Pull request #719 opened: Leave Alt+F to the pane zoom on a Claude screen; fast mode is Alt+Shift+F https://github.com/naeemba/dashboard/pull/719

<!-- comment 2026-12-22T13:07:22.516Z -->

Review loop converged after 2 rounds, ready to merge. Round 1 fixed the nit on the Alt+F pin comment in shortcuts.test.ts (3bfe40638). It rejected the Alt+N/Alt+O Claude shadows hiding pane keys as out of scope, because they were there before this PR (possible follow-up card). CI passed on the head commit.

<!-- comment 2026-12-22T13:08:54.497Z -->

Pull request #719 merged: Leave Alt+F to the pane zoom on a Claude screen; fast mode is Alt+Shift+F https://github.com/naeemba/dashboard/pull/719

<!-- comment 2026-12-22T13:09:29.870Z -->

Pull request #719 merged: Leave Alt+F to the pane zoom on a Claude screen; fast mode is Alt+Shift+F https://github.com/naeemba/dashboard/pull/719
