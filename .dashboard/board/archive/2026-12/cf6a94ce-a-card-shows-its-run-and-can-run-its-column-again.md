---
id: cf6a94ce-7259-4c7c-9786-9d9d9a061f5b
title: A card shows its run, and can run its column again
column: Done
order: 829
priority: high
milestone: v3/column workflows
parent: null
branch: a-card-shows-its-run-and-can-run-its-column
pullRequest: 843
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-29T11:52:52.448Z
updatedAt: 2026-12-29T21:34:00.768Z
finishedAt: 2026-12-29T21:34:00.768Z
---

The card says which column's run it is in and what it waits for, and a key or a click runs its column again.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 15. The card shows which column's run it is in, and whether it works, waits for a place, or waits for you. A card can run its column again, by key and by mouse. Runs use the same queue and limits as any worker. After a restart a run goes on. The agent of a run closes when the run ends, and the next run waits, and says so, while its files are not committed.
- The new key is in the help dialog.

## Not included

- Moving a card while its run works: the next card.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

ab3fecba-441f-42c4-b509-1089cfe85b41 (The app asks you when an agent has a question or a card keeps failing)

<!-- comment 2026-12-29T20:40:57.092Z -->

Pull request #843 opened: feat(board): a card shows its run, and can run its column again https://github.com/naeemba/dashboard/pull/843

<!-- comment 2026-12-29T21:20:55.494Z -->

Converged, ready to merge: the review loop on #843 ran 2 rounds, fixed all 9 findings (3 medium, 3 low, 3 nit), rejected none, and left nothing open. CI passed on the head commit 5e17d2acd. Not merged; that is yours.

<!-- comment 2026-12-29T21:34:00.666Z -->

Pull request #843 merged: feat(board): a card shows its run, and can run its column again https://github.com/naeemba/dashboard/pull/843
