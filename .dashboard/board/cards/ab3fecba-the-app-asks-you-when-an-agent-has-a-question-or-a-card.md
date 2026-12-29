---
id: ab3fecba-441f-42c4-b509-1089cfe85b41
title: The app asks you when an agent has a question or a card keeps failing
column: Backlog
order: 120
priority: high
milestone: v3/column workflows
parent: null
createdAt: 2026-12-29T11:52:40.524Z
updatedAt: 2026-12-29T11:52:40.524Z
---

An agent can end with a question, which you answer and it goes on. A card that fails twice in a column, or keeps coming back to it, stops and waits for you.

Words: an instruction is the text a column gives an agent; it can name a skill or say the work in plain words. A run is one agent working on one card for one column's instruction. A result is how a run ends: pass, fail or question, with a short reason. Numbers are the spec's.

## Done when

- 12. **Question** leaves the card where it is and shows the question in what needs you. The answer goes to the same agent, which goes on.
- 14. The app asks you instead of moving the card on its second fail in the same column, showing both reasons, and before its seventh run in the same column. A pass in that column, or your moving the card, starts both counts again.

## Not included

- Showing the run on the card itself: the next card.

## Spec

docs/board/column-workflows-spec.md, approved 2026-12-29. Its Approach and "Decided for you" parts hold too.

## After

454d6d24-fd99-464b-b7ec-db2e666d30f0 (An instruction you have not seen is shown to you before it runs)
