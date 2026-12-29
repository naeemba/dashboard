---
id: 454d6d24-fd99-464b-b7ec-db2e666d30f0
title: An instruction you have not seen is shown to you before it runs
column: Done
order: 827
priority: high
milestone: v3/column workflows
parent: null
branch: an-instruction-you-have-not-seen-is-shown-t
pullRequest: 841
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-29T11:52:28.219Z
updatedAt: 2026-12-29T18:21:54.098Z
finishedAt: 2026-12-29T18:21:54.098Z
---

Text that came from git or from an agent runs only after the person at this computer has seen it. A run after a sandboxed agent stays in the sandbox.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 27. An instruction runs only after the person at this computer has seen that text. One written in the form counts as seen. One that came from git or from an agent is shown once, before its first run. Until they agree, the column starts nothing.
- 28. A run on a branch that an agent in the sandbox worked on is in the sandbox as well. If it can't be, it waits until the person starts it, as the review does today.
- What was seen is kept on this computer, never in the repository.
- Until there is a form, text written in the file by hand is shown once too.

## Not included

- The form.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

375033e5-9ced-41fd-a946-27a091bb0de1 (A card that enters a column with an instruction starts an agent, and its pass or fail moves the card)

<!-- comment 2026-12-29T17:37:53.331Z -->

Pull request #841 opened: feat(board): run a column's instruction only once you have read it https://github.com/naeemba/dashboard/pull/841

<!-- comment 2026-12-29T18:20:39.423Z -->

Review loop on #841 converged after 4 rounds: 13 findings fixed, 0 rejected, nothing open. CI passed on the head commit b2ddc0cde. Ready to merge. One change beyond the card: every small dialog and search dialog now ignores a held Enter or Escape.

<!-- comment 2026-12-29T18:21:53.894Z -->

Pull request #841 merged: feat(board): run a column's instruction only once you have read it https://github.com/naeemba/dashboard/pull/841
