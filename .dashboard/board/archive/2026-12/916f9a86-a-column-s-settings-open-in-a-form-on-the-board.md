---
id: 916f9a86-b638-41cb-8f73-d05d7eebc0e4
title: A column's settings open in a form on the board
column: Done
order: 835
priority: high
milestone: v3/column workflows
parent: null
branch: a-column-s-settings-open-in-a-form-on-the-b
pullRequest: 854
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-29T11:53:49.716Z
updatedAt: 2026-12-30T03:04:10.108Z
finishedAt: 2026-12-30T03:04:10.108Z
---

Everything a column can have is set in one form, by key and by mouse, and saved to the board's file.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 23. A column's settings open from the board, by key and by mouse, as a form with every field of 1, 4 and 16. Only the name and the type are required.
- An instruction written in the form counts as seen (from 27).
- The new key is in the help dialog.
- The pull request has pictures of the form.

## Not included

- Adding, renaming, reordering and deleting columns: the next card.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

421a718a-e240-4fdd-b83b-ec17dc028779 (A column chooses its agent and model, and where the card sits while it works)

<!-- comment 2026-12-30T01:59:48.035Z -->

For whoever builds this:
- In a test copy of the app use a script standing in for the model and a dummy key, never a copied sign-in: don't run scripts/performance/stage-screenshots.sh.
- /home has about 6 GB free: one test copy at a time, removed when done.
- Use the app's own field, select and dialog components, with their padding and spacing, so the form looks like the rest of the app. Put screenshots of it, light and dark, in the pull request.
- Before the pull request opens, try the finished form in a test copy by keyboard alone and by mouse, and say what you could not try.

<!-- comment 2026-12-30T02:24:05.316Z -->

Pull request #854 opened: Open a column's settings in a form on the board https://github.com/naeemba/dashboard/pull/854

<!-- comment 2026-12-30T02:56:18.207Z -->

Converged, ready to merge. Review loop on #854: 2 rounds, 9 findings fixed, 0 rejected, nothing open. CI passed on the head commit, b4cb43d7b. No round changed what the card asked for.

<!-- comment 2026-12-30T03:03:22.464Z -->

Last try of the final build (b4cb43d7b) in a test copy: all four checks worked, nothing changed, still ready to merge. An instruction saved with blank lines at its end started the agent without being shown again, and pass moved the card to the column the form names. A cleared instruction started nothing. Undo right after a save took the instruction back out on a board with no settings file. By mouse, in both looks: one click on the gear with a card's title box open, and selecting text in the instruction. Limit: Claude Code's auto mode has no safety check with a stand-in model, so it refused the agent's own result command; the test ran that same command from the agent's environment instead.

<!-- comment 2026-12-30T03:04:09.949Z -->

Pull request #854 merged: Open a column's settings in a form on the board https://github.com/naeemba/dashboard/pull/854
