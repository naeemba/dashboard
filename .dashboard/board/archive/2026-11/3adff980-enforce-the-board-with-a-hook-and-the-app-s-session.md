---
id: 3adff980-a0c0-4d92-ae6b-0997381d3d69
title: Enforce the board with a hook and the app's session instructions, then delete the CLAUDE.md board rules
column: Done
order: 16.313432835820894
priority: high
parent: null
branch: work-board-card-3adff980-a0c0-4d92-ae6b-099
pullRequest: 262
createdAt: 2026-11-09T11:27:58.506Z
updatedAt: 2026-11-09T20:55:18.796Z
finishedAt: 2026-11-09T20:55:18.796Z
---

Part 3 of 3 (after parts 1 and 2 are merged and work): enforce the board's use with a hook and the app's own session instructions, then delete the rules from CLAUDE.md.

- A PreToolUse hook refuses Edit, Write and NotebookEdit (and Bash redirects into the path, if cheaply detectable) on .dashboard/board/** with a message naming the board command. Installed for the app's own sessions (SDK hooks in chat-sessions.ts and the pane workers' settings) and offered for the user's global settings (~/.claude/settings.json) so a plain terminal Claude gets it too; the app installs it there only if missing, never rewriting the file's other entries, and the docs say so.
- What an agent must know about the board (the command exists, comment to record findings, the app moves columns from the PR) goes into the instructions the app gives its sessions (src/main/workers/dispatch.ts and the worker prompt), not CLAUDE.md.
- Then remove: the global ~/.claude/CLAUDE.md section 'Move the Card on the Board' (the file is the user's dotfiles: /home/sharp/Workspace/dotfiles/claude/CLAUDE.md; commit there on its own branch and open a PR in that repo), and the dashboard CLAUDE.md's board-rule-2 line (its hard-rules entry becomes a decision describing what the app does). board-rule-1 stays: it is a rule for people editing this codebase.
- Also the seeded .dashboard/CLAUDE.md text the app writes into projects, if it repeats any of it.
Tests: the hook's decision (which paths, which tools) pure with tests. Docs: board README, decisions, history. Engineering bar: clean, testable, readable.

<!-- comment 2026-11-09T15:22:58.069Z -->

PR #262 ready to merge (CI green): board guard hook refuses hand edits of .dashboard/board/** in every app session and, installed at launch, in ~/.claude/settings.json; board facts moved into the sessions' system prompt; the review sweep takes the pull request card.follow found, so agents no longer set --pull-request; board-rule-2 became board-decision-7, the guard is board-decision-8. Dotfiles PR naeemba/dotfiles#70 removes the global 'Move the Card on the Board' section (not merged).

<!-- comment 2026-11-09T20:55:18.796Z -->

Pull request #262 merged: Enforce the board with a hook and session instructions, retire board-rule-2 https://github.com/naeemba/dashboard/pull/262
