---
id: 309b502f-4707-4e0d-9c20-bff57d234029
title: Add, rename, reorder and delete columns in the app
column: Backlog
order: 126
priority: high
milestone: v3/column workflows
parent: null
createdAt: 2026-12-29T11:54:00.553Z
updatedAt: 2026-12-29T11:54:00.554Z
---

Today columns change only by editing a file.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 24. In the app you can add, rename, reorder and delete a column. One with cards in it is not deleted. Renaming takes its cards and every setting that points to it along. Deleting clears the settings that point to it, and says which.
- By key and by mouse, and in the help dialog.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

916f9a86-b638-41cb-8f73-d05d7eebc0e4 (A column's settings open in a form on the board)
