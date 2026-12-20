---
id: 85c44bc9-fdd4-419b-88c0-0a2f9d1dae84
title: "Friction log: the app records what agents run into, and agents can send feedback"
column: Done
order: 449
priority: medium
parent: null
branch: friction-log-the-app-records-what-agents-ru
pullRequest: 530
createdAt: 2026-12-03T12:36:06.739Z
updatedAt: 2026-12-03T14:05:30.597Z
finishedAt: 2026-12-03T14:05:30.597Z
---

User ask 2026-12-03: let agents tell us what got in their way so the app can be improved. Agents rarely notice friction themselves (sweep 5ba68c32: 88 report sends, 47 card read-backs, 33 refusals, none complained about), so the app records what it already sees and agents report what it cannot.
1. App event log: every guard refusal (heavy-run, board, shared-tooling, running-app, package-manager, worktree), job run refusal, memory kill, failed job, failed pane start/ship becomes one JSON line: time, level, kind, project, pane, card, branch, and the refused command or reason. One file under the app's config folder, rotated by size. Written where each refusal is decided, through one function, never by the agent.
2. Agent feedback: 'dashboard feedback [--level info|warn|error] "<text>"' and a feedback MCP tool with a level parameter (default info); the app attaches project, pane, card and session; same file, kind=feedback. Levels: info (a suggestion or wish: 'I needed X'), warn (something confusing or a refusal the agent believes was wrong, worked around), error (something broken that stopped the work). App events get levels too (a refusal is warn, a memory kill or failed start is error). One short prompt line for workers and mains: use it when a dashboard command confused you, refused something you believe was right, or lacked something you needed; not for progress notes.
3. A Feedback tab in the manager, required, and it must be nice and readable at a glance (the user found the current Queues tab hard to read; do not copy its run-on lines): entries grouped by day, newest first; each row a level icon and colour (info/warn/error, from the theme tokens of #523 so Catppuccin and the default both read well), a short title line, then project · worktree/card name · relative time dimmed; agent feedback and app events visually distinct; long text wrapped, not truncated into one line; filters by level, kind and project reachable from the keyboard (keyboard first, rows walked with the arrows, Enter expands the full entry with its command and context); counts per level in the header. Before/after screenshots under the default theme and Catppuccin Mocha in the PR. Help dialog blurb and a row in actions.ts per the hard rules.
4. CLI read: 'dashboard feedback list [--since <date>] [--level <l>] [--kind <k>] [--project <p>]' with counts per level and kind, for research cards.
Decisions (levels, row text, grouping, filtering) in their own modules with tests; docs in docs/<feature>.

<!-- comment 2026-12-03T13:21:29.945Z -->

Pull request #530 opened: Friction log: the app records what agents run into, and agents can send feedback https://github.com/naeemba/dashboard/pull/530

<!-- comment 2026-12-03T13:55:03.400Z -->

Review loop: converged, ready to merge. 2 rounds: round 1 fixed 10 threads (bf282559); round 2 fixed the 2 low threads left (afb5450c: --since refuses impossible dates; e81e46ff: queueRefused set only for refusals queue.run recorded, so an unreachable app still logs heavy-run). The final check marked e81e46ff rejected, but its own note calls the fix correct; thread PRRT_kwDOUMhmY86_Lk-Y left for a human to confirm. CI green on the head commit. The card's scope and design are unchanged.

<!-- comment 2026-12-03T14:05:30.563Z -->

Pull request #530 merged: Friction log: the app records what agents run into, and agents can send feedback https://github.com/naeemba/dashboard/pull/530
