---
id: d9c518e5-e239-4150-9eb0-1059c65bafb4
title: Move settings-view finish() parsing into settings-rows with tests
column: Done
order: 376
priority: medium
parent: null
branch: move-settings-view-finish-parsing-into-sett
pullRequest: 453
createdAt: 2026-11-28T21:36:51.812Z
updatedAt: 2026-11-29T01:02:17.666Z
finishedAt: 2026-11-29T01:02:17.666Z
---

Whole-app review 2026-11-29.
Problem: finish() (settings-view.ts:165-204) is an eight-branch decision in a view that cannot be tested (no DOM environment): text to Settings or a refusal for colour (165), font size (169), font name with empty meaning the shipped font (172), weather place with empty meaning DEFAULT_WEATHER_PLACE (178), host port with empty meaning null (182), budget percentage (186-191) and shell (195). Only worker-cap was extracted (settings-rows.ts:25 withWorkerCap, tested in settings-rows.test.ts:47); withBudgetPercentage (settings-rows.ts:17) is tested but the parse and refusal in front of it is not. The validity predicates (isHexColor, isFontSize, isPort, isBudgetPercentage) are already tested in shared/settings/settings.test.ts. workflow-rule-2: a branch owes a test wherever it lives.
What happens: change what an empty box means (say an empty port becomes 'the default port') or typo a refusal sentence, and nothing fails.
Root fix: one function in settings-rows.ts mapping (row, text, settings) to `{ settings } | { refused }`, reusing the shared predicates, withBudgetPercentage and withWorkerCap. finish() only calls say() or commit().
Deleted: the eight branches in finish().
Guard: settings-rows.test.ts cases for each empty-box mapping (default font, DEFAULT_WEATHER_PLACE, null port, null budget) and each refusal sentence, not the predicates already tested.
Files: src/renderer/settings/settings-view.ts, src/renderer/settings/settings-rows.ts, src/renderer/settings/settings-rows.test.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T00:25:53.491Z -->

PR #453. Siblings: budget --cap/--pace (src/main/actions/settings/budget.ts) built the same refusal sentence; both doors now use budgetPercentageRefusal in shared/settings. No other door parses these boxes' text. PR #444 also touches docs/settings/history.md (append-only, trivial conflict at most).

<!-- comment 2026-11-29T00:26:16.927Z -->

Pull request #453 opened: Decide what a settings box's text means in settings-rows, under a test https://github.com/naeemba/dashboard/pull/453

<!-- comment 2026-11-29T01:01:18.260Z -->

Converged, ready to merge. Review loop: 1 round, floor-addressed. 3 low/nit threads fixed (74c0ed79, ab0ab0c8, b08aecb8): dropped the redundant isEditable guard before startEditing, so a row kind missing from EDITABLE_KINDS fails typecheck instead of being ignored on Enter; an empty font box now uses an exported DEFAULT_FONT and editedSettings lost its unused isMac parameter; editedSettings trims its own text, with a test. All 3 accepted by the final check. Nothing open. No conflict with main. CI green on the head commit. Card scope and design unchanged.

<!-- comment 2026-11-29T01:02:17.633Z -->

Pull request #453 merged: Decide what a settings box's text means in settings-rows, under a test https://github.com/naeemba/dashboard/pull/453
