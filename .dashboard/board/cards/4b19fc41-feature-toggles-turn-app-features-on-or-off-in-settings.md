---
id: 4b19fc41-b73e-4307-a1c8-3e75b4b37a58
title: "Feature toggles: turn app features on or off in settings, respected by the CLI, MCP tools and UI"
column: Backlog
order: 0
priority: medium
parent: null
createdAt: 2026-12-10T16:13:09.212Z
updatedAt: 2026-12-10T16:13:09.212Z
---

Goal: modularize the app so each feature can be turned off in settings.json (per user, maybe per project), and every way in respects it:
- UI: a turned-off feature's mode, keys, help rows, status-bar items and popups are gone (not greyed out).
- CLI: its `dashboard <noun>` commands refuse with a one-line "the <feature> feature is off in settings" (errors-rule-1: the predicate lives where it is enforced).
- MCP: its tools are not listed by the dashboard MCP server, so agents never see them; a stale call refuses the same way.
- Prompts: main's and workers' instructions drop the lines about a turned-off feature (e.g. no browser-tools paragraph when the browser is off).

Design first, before code:
1. Pick the feature list. Candidates follow `docs/<feature>/`: board, browser, notes, nvim, workers/pane pool, review loop, jobs queue, budget, remote host, updates, paste boxes, held notices. Say which are core and cannot turn off (chat, panes?).
2. One registry module in `src/shared/` naming each feature, its default, and what it owns (actions in `src/main/actions/<noun>/`, command nouns, MCP tool names, `ACTIONS` key rows, `PROJECT_MODES` rows, prompt sections). Every door reads that one registry (actions-rule-1), never its own copy of the check.
3. Dependencies between features (e.g. ship needs board and workers; review loop needs workers). Turning one off says which others go with it.
4. Live or restart: does flipping a toggle take effect at once (settings are already read live for workers.*) or on restart? Prefer live where cheap.
5. Where the settings UI shows the toggles (keyboard first: a row per feature, conventions-rule-1).

Deliver: a decision in docs (new feature folder or `docs/settings/`), the registry with its test, then one feature wired end to end (the browser is a good first: UI, `browser` command, browser_ MCP tools, prompt paragraph) to prove the pattern. The rest can be follow-up cards.
