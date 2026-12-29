---
id: 52f39deb-d1ed-4228-aeac-45f3a3f3a259
title: "Moving a card while its agent works asks: stop it, or let it finish"
column: Review
order: 0
priority: high
milestone: v3/column workflows
parent: null
branch: moving-a-card-while-its-agent-works-asks-st
pullRequest: 844
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-29T11:53:06.051Z
updatedAt: 2026-12-29T21:53:58.579Z
---

Today the card moves and its agent carries on unasked.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 20. Moving a card while its run works asks: stop it, or let it finish. A run left to finish no longer moves the card, and the new column's run starts after it. A move by an agent's command is refused while a run works, and says why.
- By key and by mouse.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

cf6a94ce-7259-4c7c-9786-9d9d9a061f5b (A card shows its run, and can run its column again)

<!-- comment 2026-12-29T21:53:58.345Z -->

Pull request #844 opened: Ask to stop a card's run or let it finish when the card is moved https://github.com/naeemba/dashboard/pull/844
