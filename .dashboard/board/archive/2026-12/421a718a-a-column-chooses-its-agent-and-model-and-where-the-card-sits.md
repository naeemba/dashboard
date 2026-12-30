---
id: 421a718a-e240-4fdd-b83b-ec17dc028779
title: A column chooses its agent and model, and where the card sits while it works
column: Done
order: 834
priority: high
milestone: v3/column workflows
parent: null
branch: a-column-chooses-its-agent-and-model-and-wh
pullRequest: 852
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-29T11:53:39.400Z
updatedAt: 2026-12-30T01:59:59.584Z
finishedAt: 2026-12-30T01:59:59.584Z
---

A column can name the agent and model its runs use, so one agent builds and another does the QA. It can also name a column the card sits in while the run works, as a card dropped in Ship sits in Doing.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 4, the last two fields: where the card sits while the run works, and the agent and model. Both optional. With no agent named, the project's default runs.
- Moving to the column it sits in does not start that column's own instruction, and the result still goes by the column whose run it is.

## Not included

- The form.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

ddcc1b3d-5e99-4f65-92be-d3c79856706b (A column says which pull requests bring cards to it)

<!-- comment 2026-12-30T01:02:39.882Z -->

For whoever builds this:
- In a test copy of the app use a script standing in for the model and a dummy key, never a copied sign-in: don't run scripts/performance/stage-screenshots.sh.
- /home has about 5 GB free: one test copy at a time, removed when done.
- Before the pull request opens, try the finished change in a test copy and say what you could not try.

<!-- comment 2026-12-30T01:25:58.620Z -->

Pull request #852 opened: Let a column choose its agent and model, and where its card sits meanwhile https://github.com/naeemba/dashboard/pull/852

<!-- comment 2026-12-30T01:58:57.771Z -->

Review loop on #852: converged, ready to merge. Two rounds, 7 findings fixed, none rejected, nothing open. Main was merged in afterwards (bbc807ded) for a conflict in docs/board/decisions.md, both entries kept. CI passes on that commit. No round changed what the card asked for or its design.

<!-- comment 2026-12-30T01:59:59.511Z -->

Pull request #852 merged: Let a column choose its agent and model, and where its card sits meanwhile https://github.com/naeemba/dashboard/pull/852
