---
id: 2850437c-399a-4a94-a290-b1021b086684
title: "Start a column from an example: building a card, QA or review"
column: Done
order: 837
priority: high
milestone: v3/column workflows
parent: null
branch: start-a-column-from-an-example-building-a-c
pullRequest: 857
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-29T11:54:11.747Z
updatedAt: 2026-12-30T11:46:24.725Z
finishedAt: 2026-12-30T11:46:24.725Z
---

A new board has four simple columns and starts nothing. Any board can add a column from an example and change its text.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 32. A new board has To do, Doing, Done and Cancelled, with types and nothing else. Any board can add from a few examples: building a card, QA and review. An example is text you then own, and names no skill of anyone's.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

309b502f-4707-4e0d-9c20-bff57d234029 (Add, rename, reorder and delete columns in the app)

<!-- comment 2026-12-30T11:04:05.950Z -->

For whoever builds this:
- In a test copy of the app use a script standing in for the model and a dummy key, never a copied sign-in: don't run scripts/performance/stage-screenshots.sh.
- /home has about 9 GB free: one test copy at a time, removed when done.
- Use the app's own components and spacing, like the column form of #854 and #856. Put screenshots, light and dark, in the pull request.
- Before the pull request opens, try the finished change in a test copy by keyboard alone and by mouse, and say what you could not try.

<!-- comment 2026-12-30T11:21:23.392Z -->

Pull request #857 opened: [Feat] Start a new column from an example, on a new board of four https://github.com/naeemba/dashboard/pull/857

<!-- comment 2026-12-30T11:45:22.012Z -->

Review loop on #857 converged, ready to merge: 2 rounds, 6 findings fixed, 0 rejected, nothing open. CI passed on the head commit 8160c1678. No round changed what the card asked for.

<!-- comment 2026-12-30T11:46:24.395Z -->

Pull request #857 merged: [Feat] Start a new column from an example, on a new board of four https://github.com/naeemba/dashboard/pull/857
