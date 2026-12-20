---
id: 0d32162f-50b4-4aa1-9ca7-39f6719f4c84
title: "Catch release stoppers at pull request time: the README check, and a command bundle that cannot load under node"
column: Done
order: 491
priority: medium
parent: null
branch: catch-release-stoppers-at-pull-request-time
pullRequest: 582
createdAt: 2026-12-07T13:44:31.691Z
updatedAt: 2026-12-07T14:05:41.765Z
finishedAt: 2026-12-07T14:05:41.765Z
---

- scripts/release.sh stopped twice this week on "README.md has not changed since the last release" for merged pull requests that change what a person sees or runs, each time needing a README pull request before the release. The same check can run on a pull request: one that changes a key, a command verb, an MCP tool, a setting or the help dialog without touching README.md gets a failing or warning check, with the --readme-ok equivalent for one that needs nothing.
- 2.69.0 shipped command bundles that require electron and failed under plain node in every session. The guard added in #577 runs only in scripts/rebuild.sh. Run it in CI: build the four command bundles and run each `--version` (or grep for require("electron")) under plain node, on Linux and Windows.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-07T13:51:42.209Z -->

Pull request #582 opened: Catch release stoppers at pull request time: the README check and command bundles requiring electron https://github.com/naeemba/dashboard/pull/582

<!-- comment 2026-12-07T13:51:49.348Z -->

No review worktree: /home/sharp/.claude/workflows/pr-loop.js is missing or differs from the checkout's; run `cd '/home/sharp/Workspace/new-workspace/personal/claude-pr-loop' && ./install.sh`, then start the review again

<!-- comment 2026-12-07T14:04:42.119Z -->

Review loop on #582: floor-addressed after 1 round, ready to merge. 3 findings (2 low, 1 nit), all fixed in 501f6a81, f1c6dbbb, 05cfd5e1; the final check accepted all three. Nothing open, nothing waiting on a person, no conflict with main. CI passed on the head commit. No round changed what the card asked for or its design.

<!-- comment 2026-12-07T14:05:41.712Z -->

Pull request #582 merged: Catch release stoppers at pull request time: the README check and command bundles requiring electron https://github.com/naeemba/dashboard/pull/582
