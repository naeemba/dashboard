---
id: 682bdced-1dd1-49d1-8f47-59241f394768
title: Warn when node is not on the PATH the app read from the login shell
column: Done
order: 587
priority: medium
parent: null
branch: warn-when-node-is-not-on-the-path-the-app-r
pullRequest: 682
createdAt: 2026-12-21T12:15:55.209Z
updatedAt: 2026-12-21T15:00:41.354Z
finishedAt: 2026-12-21T15:00:19.868Z
---

Size S.

Why: on 2026-12-21 the user's .zshrc loaded fnm through zsh-defer, which never runs in the `$SHELL -ilc` read in src/main/app/shell-path.ts. The app's PATH had no node. Every session's dashboard MCP server failed with 'Executable not found in $PATH: stdio', and the board hooks, `node "$DASHBOARD_COMMAND"` and pnpm in jobs all failed with 'node: command not found'. Nothing said why. The user fixed it on their machine in ~/.zshenv; this card makes the next occurrence explain itself.

Acceptance:
- Once the login shell's PATH is read (loginShellPathRead), the app checks whether `node` resolves on it.
- When it does not, the person sees one clear warning, shown where the app already shows such warnings (follow reportingFallback and the existing log/notice pattern; do not invent a new surface). It says node was not found on the login shell's PATH, that hooks, the dashboard MCP server and dashboard commands need it, and that the shell's non-interactive startup (e.g. ~/.zshenv) must put it on PATH.
- At most once per app run, and not again while it is still missing.
- The decision (is node on this PATH) is its own small module with a .test.ts (workflow-rule-2). A refusal or warning text follows errors-rule-1.
- The feature's docs change in the same PR (docs/app or wherever shell-path is documented).

Out of scope (suggest as a follow-up, do not build): checking gh, pnpm or git the same way; falling back to a node the app finds itself.

Flow: failing test first and check it bites; tiny one-line commits `type(scope): subject`, no AI attribution; no em or en dashes in code, copy, docs or commits; pnpm check passes before the PR.

<!-- comment 2026-12-21T13:12:38.771Z -->

Pull request #682 opened: Warn when node is not on the login shell's PATH https://github.com/naeemba/dashboard/pull/682

<!-- comment 2026-12-21T13:13:05.754Z -->

Pull request #682 opened: Warn when node is not on the login shell's PATH https://github.com/naeemba/dashboard/pull/682

<!-- comment 2026-12-21T13:13:14.039Z -->

No review worktree: /pr-loop is not installed (no /Users/moharnadreza/.claude/commands/pr-loop.md); install it with `git clone https://github.com/naeemba/claude-pr-loop && cd claude-pr-loop && ./install.sh`, then start the review again

<!-- comment 2026-12-21T15:00:19.829Z -->

Pull request #682 merged: Warn when node is not on the login shell's PATH https://github.com/naeemba/dashboard/pull/682

<!-- comment 2026-12-21T15:00:41.283Z -->

Pull request #682 merged: Warn when node is not on the login shell's PATH https://github.com/naeemba/dashboard/pull/682
