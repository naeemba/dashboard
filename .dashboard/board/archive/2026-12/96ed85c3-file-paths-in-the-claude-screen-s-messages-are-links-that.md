---
id: 96ed85c3-2514-4089-8614-91c809419cf9
title: File paths in the Claude screen's messages are links that open the file in the viewer
column: Done
order: 560
priority: medium
parent: null
branch: file-paths-in-the-claude-screen-s-messages
pullRequest: 655
createdAt: 2026-12-19T16:11:16.106Z
updatedAt: 2026-12-19T20:32:29.568Z
finishedAt: 2026-12-19T20:32:29.568Z
---

Messages on the Claude screen name files all the time (`src/main/workers/project-brief.ts:55`, `docs/jobs/decisions.md`, `/tmp/cg-index.log`), but the user cannot open them from there. Make each path a file link: a click, or a keyboard pick in the style of the terminal panes' Alt+O letter hints (keyboard first, conventions-rule-1), opens the file in the drawer's doc viewer, the popup that already exists. A `:line` suffix scrolls the viewer to that line.

- Relative paths resolve against the project and, for a worker's report, against that worker's worktree. Absolute and `~/` paths are opened as they are. A path that names no file stays plain text.
- What counts as a path is decided by a module beside a test. The nvim feature already decides this for terminal panes without touching the disk; reuse it rather than writing a second one (errors-rule-1 spirit, fix-at-the-shared-root).
- Files outside the project open read-only in the viewer. Secret dotfiles (`.env*`, credentials) are never opened.

Out of scope, by the user's word: showing the file in a right-hand pane instead of the popup. The user is still thinking about that one, so don't build it or card it.

Depends on the Explorer card (the viewer that opens any file). Done when: paths link in main's and workers' messages, click and keyboard both work, and the docs/chat README scenarios are updated.

<!-- comment 2026-12-19T18:10:50.503Z -->

Stopped at the gate, no code written. This card depends on the Explorer card (edc75263, Doing), which has nothing pushed yet: no origin branch and no open PR. Opening `src/main/workers/project-brief.ts:55` from a message needs the viewer to read any file and scroll to a line. Today docScope/readDoc in src/main/drawer/docs-list.ts refuse everything outside docs/, and the viewer has no line numbers. Widening those functions is the Explorer card's core change, and the Ctrl+P card (0f879bd4) needs it too. Building it here would mean two branches rewriting the same functions. The parts that don't depend on it: path detection (reuse fileLinksIn in src/renderer/nvim/file-links.ts), linking paths in the chat view, the letter-hint pick, and resolving against the worker's worktree. Plan: start once the Explorer PR is open, branched off it or off main after it merges.

<!-- comment 2026-12-19T18:38:17.693Z -->

Pull request #655 opened: File paths in the Claude screen's messages open the file in the viewer https://github.com/naeemba/dashboard/pull/655

<!-- comment 2026-12-19T19:07:59.433Z -->

Review loop converged in 3 rounds, ready to merge. Round 1 fixed 5 findings: null-answered paths are now asked again, file links work in the agent conversation log, secrets are judged relative to the folder the file was found in, and two nits. Round 2 fixed 1: a call's null path is asked again once its result is drawn. Nothing rejected and nothing open. The updated base (#653) merged in cleanly as 0db72466; the shared holdsSecrets predicate covers .envrc here too. Scope unchanged.

<!-- comment 2026-12-19T20:32:29.528Z -->

Pull request #655 merged: File paths in the Claude screen's messages open the file in the viewer https://github.com/naeemba/dashboard/pull/655
