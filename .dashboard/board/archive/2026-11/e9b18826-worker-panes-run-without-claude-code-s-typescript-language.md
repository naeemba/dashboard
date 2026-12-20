---
id: e9b18826-96e3-45f7-8364-dcd4a5254c15
title: Worker panes run without Claude Code's TypeScript language server, or share one
column: Done
order: 424
priority: medium
parent: null
branch: worker-panes-run-without-claude-code-s-type
pullRequest: 505
createdAt: 2026-11-30T19:18:38.038Z
updatedAt: 2026-11-30T19:52:26.271Z
finishedAt: 2026-11-30T19:52:26.271Z
---

Measured 2026-11-30: every new-crm worker pane runs its own tsserver (node .../typescript/lib/tsserver.js --useInferred, started by Claude Code's LSP integration), 1.4-1.7G each, 3 at once = ~4.5G; the research (d3662716) measured 1.7G too. That is the largest share of a light new-crm pane. Ask: find how Claude Code starts the LSP (setting, plugin, env) and decide with evidence between (a) turning it off for worker panes (keep it for main and for panes the person opens by hand) and (b) a cap or shared server; measure what workers lose without it (diagnostics after edits?) on a real card. Make it a setting with the chosen default. Quality bar: engineer it properly; every door (pane-shells, chat-sessions/screen host, job-runner, task-runner — withPaneId / scopedCommand are the shared points), docs, settings, no dead code, pnpm check green; list what only a hand check in the rebuilt app proves. 
ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-30T19:25:13.502Z -->

Overlap check: card 1f86fb72 (Each pane's temp folder lives on disk; branch each-pane-s-temp-folder-lives-on-disk-not-i, uncommitted) edits src/main/chat/chat-sessions.ts, src/main/main.ts, src/main/command/pane-environment.ts. This card's fix lands in src/main/workers/dispatch.ts (appSessionSettings, the one settings object every worker session, terminal or screen, is started with), src/shared/settings/settings.ts and a new module; it aims to leave chat-sessions.ts and pane-environment.ts untouched, so at most a small main.ts overlap. Finding so far: the tsserver comes from the typescript-lsp plugin (user settings enabledPlugins); ENABLE_LSP_TOOL=0 does not stop it (tested, 2 servers still load); a --settings layer with enabledPlugins {<lsp plugin>: false} does (0 servers). Claude Code has no shared-server option: each session spawns its own over stdio.

<!-- comment 2026-11-30T19:40:08.574Z -->

Pull request #505 opened: Start workers without Claude Code's language-server plugins https://github.com/naeemba/dashboard/pull/505

<!-- comment 2026-11-30T19:51:24.358Z -->

Review loop: converged, ready to merge. floor-addressed after 2 rounds, 2 findings addressed, 0 rejected (commits 89cbeeb2, fac2e853, both docs wording). Final check accepted fac2e853. No thread is open, nothing waits on a person, there is no conflict with main, and CI is green on the head commit.

<!-- comment 2026-11-30T19:51:45.010Z -->

Correction: round 1 (89cbeeb2) was not docs-only. It changed the /work-card skill text (work-card-skill.ts) and added a decision to docs/workers/decisions.md: a worker now registers the type-check once, after its type-changing edits, not after each one. Round 2 (fac2e853) was docs only.

<!-- comment 2026-11-30T19:52:26.235Z -->

Pull request #505 merged: Start workers without Claude Code's language-server plugins https://github.com/naeemba/dashboard/pull/505
