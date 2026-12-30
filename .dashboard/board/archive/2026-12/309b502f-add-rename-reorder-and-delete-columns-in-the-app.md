---
id: 309b502f-4707-4e0d-9c20-bff57d234029
title: Add, rename, reorder and delete columns in the app
column: Done
order: 836
priority: high
milestone: v3/column workflows
parent: null
branch: add-rename-reorder-and-delete-columns-in-th
pullRequest: 856
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-29T11:54:00.553Z
updatedAt: 2026-12-30T11:04:24.137Z
finishedAt: 2026-12-30T11:04:24.137Z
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

<!-- comment 2026-12-30T03:04:12.045Z -->

For whoever builds this:
- In a test copy of the app use a script standing in for the model and a dummy key, never a copied sign-in: don't run scripts/performance/stage-screenshots.sh.
- /home has about 8 GB free: one test copy at a time, removed when done.
- Use the app's own components and spacing, like the column form of #854. Put screenshots, light and dark, in the pull request.
- Before the pull request opens, try the finished change in a test copy by keyboard alone and by mouse, and say what you could not try.

<!-- comment 2026-12-30T10:17:20.164Z -->

Pull request #856 opened: [Feat] Add, rename, reorder and delete columns in the app https://github.com/naeemba/dashboard/pull/856

<!-- comment 2026-12-30T11:03:12.180Z -->

Review loop on #856 converged, ready to merge: 2 rounds, 10 findings fixed, 0 rejected, nothing open. CI passed on the head commit 5abd7d5b9. The loop added one refusal: a column with a ship sent from this screen that is not back yet is not deleted.

<!-- comment 2026-12-30T11:04:24.017Z -->

Pull request #856 merged: [Feat] Add, rename, reorder and delete columns in the app https://github.com/naeemba/dashboard/pull/856
