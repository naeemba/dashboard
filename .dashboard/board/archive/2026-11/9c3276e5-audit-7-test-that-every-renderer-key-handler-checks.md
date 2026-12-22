---
id: 9c3276e5-21c8-4ffd-acc6-bfe1829c6c95
title: "Audit 7: test that every renderer key handler checks isModified first"
column: Done
order: 16.35820895522388
priority: high
parent: null
branch: work-board-card-9c3276e5-21c8-4ffd-acc6-bfe
pullRequest: 280
createdAt: 2026-11-09T15:32:55.654Z
updatedAt: 2026-11-09T20:55:37.392Z
finishedAt: 2026-11-09T20:55:37.392Z
---

A test walks src/renderer/ for keydown listeners reading event.key and wants isModified (or isBareCharacter) first; keys-rule-1's exceptions are a named list in the test.

From the CLAUDE.md audit, docs/workflow/claude-md-audit.md (card fad098f2). The rule stays in CLAUDE.md until card 13 deletes it.

<!-- comment 2026-11-09T16:32:04.981Z -->

Shipped in #280: key-modifiers.test.ts parses every renderer keydown listener, onkeydown and viewer keys option with the TypeScript parser and fails one that reads the key before isModified/isBareCharacter; keys-rule-1's exceptions (search box Tab, board filter, notes, drawer) are a named list, armed settings and the manager list pass as written. data-viewer and status-error now guard first. Ready to merge; the CLAUDE.md line stays for Audit 13.

<!-- comment 2026-11-09T20:55:37.392Z -->

Pull request #280 merged: Audit 7: test that every renderer key handler checks isModified first https://github.com/naeemba/dashboard/pull/280
