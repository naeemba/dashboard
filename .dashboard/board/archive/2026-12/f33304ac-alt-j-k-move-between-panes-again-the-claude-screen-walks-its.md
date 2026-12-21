---
id: f33304ac-c15c-4f0e-a76d-a0ee851029b5
title: Alt+J/K move between panes again; the Claude screen walks its conversation with Alt+Up/Down
column: Done
order: 583
priority: medium
parent: null
branch: alt-j-k-move-between-panes-again-the-claude
pullRequest: 687
createdAt: 2026-12-21T13:03:35.793Z
updatedAt: 2026-12-21T14:16:23.177Z
finishedAt: 2026-12-21T14:15:49.816Z
---

Alt+J/K are bound twice (src/shared/keys/actions.ts): terminal-move-up/down moves between panes, and claude-select-up/down walks the conversation. When a Claude screen has the keyboard the Claude key wins (chatShadow, src/shared/keys/lookup.ts). Main and every worker are Claude screens now, so Alt+J/K never moves between panes from them: you press Alt+J in main to reach the worker below and the highlight moves down main's messages instead (user, 2026-12-21).

Want:
- claude-select-up/down ship on Alt+Up / Alt+Down (checked free on the Claude screen); Alt+J/K are terminal-move's alone, from a Claude screen too.
- A user's settings.json that rebound either keeps its binding.
- If no shipped pair is left shadowed on Alt+J/K, the comment in lookup.ts that names them stops naming them; the Alt+O and Alt+N pairs are untouched.
- Help dialog rows and blurbs, the which-key strip and docs/keys/README.md updated (keys-rule-2); shortcuts/help tests follow.

<!-- comment 2026-12-21T14:03:18.138Z -->

Pull request #687 opened: Walk the Claude screen's conversation on Alt+Up/Down, leaving Alt+J/K to the panes https://github.com/naeemba/dashboard/pull/687

<!-- comment 2026-12-21T14:03:40.172Z -->

Pull request #687 opened: Walk the Claude screen's conversation on Alt+Up/Down, leaving Alt+J/K to the panes https://github.com/naeemba/dashboard/pull/687

<!-- comment 2026-12-21T14:14:48.342Z -->

Review loop converged in 2 rounds, CI green on the head commit: ready to merge. Round 1 fixed comments/docs only (65ac5237b: macOS Option+Up/Down cost noted in actions.ts; 09e930ce5: Alt+F added to lookup.ts shadow list, keys README tidied). Rejected as out of scope: Alt+F zoom shadowed by fast mode, a clash that predates this PR and wants its own card. Nothing left open.

<!-- comment 2026-12-21T14:15:49.743Z -->

Pull request #687 merged: Walk the Claude screen's conversation on Alt+Up/Down, leaving Alt+J/K to the panes https://github.com/naeemba/dashboard/pull/687

<!-- comment 2026-12-21T14:16:23.107Z -->

Pull request #687 merged: Walk the Claude screen's conversation on Alt+Up/Down, leaving Alt+J/K to the panes https://github.com/naeemba/dashboard/pull/687
