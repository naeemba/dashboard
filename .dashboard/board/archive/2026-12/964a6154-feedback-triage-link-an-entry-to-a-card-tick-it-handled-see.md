---
id: 964a6154-b476-4102-a6ad-4cab75c089b9
title: "Feedback triage: link an entry to a card, tick it handled, see only what is new"
column: Done
order: 460
priority: medium
parent: null
branch: feedback-triage-link-an-entry-to-a-card-tic
pullRequest: 544
createdAt: 2026-12-04T13:10:40.637Z
updatedAt: 2026-12-04T14:04:20.108Z
finishedAt: 2026-12-04T14:04:20.108Z
---

User ask 2026-12-04: as the friction log grows, only new entries should need a look. Each entry (or group of identical entries) can be linked to a board card and ticked handled. The log lines stay as they are; triage state is stored beside them, keyed by a stable entry id. Feedback tab: default filter shows new (untriaged) entries; a key links the selected entry to a card (a picker over the project's cards, or creates one from the entry), a key ticks it handled; a linked entry shows its card's title and column, and opens the card on Enter; when the linked card moves to Done its entries count as handled. Group repeats (same kind and same command or text) into one row with a count, so 33 heavy-run refusals do not bury a new item. Header shows counts of new/linked/handled. CLI and MCP: 'dashboard feedback list --new', 'feedback link <entry> <card id>', 'feedback handled <entry>'. Keyboard first, help dialog and actions.ts rows, decisions in modules with tests, screenshots under default and Catppuccin Mocha on an orphan branch.

<!-- comment 2026-12-04T13:25:09.309Z -->

Pull request #544 opened: Feedback triage: link an entry to a card, tick it handled, see only what is new https://github.com/naeemba/dashboard/pull/544

<!-- comment 2026-12-04T14:02:50.238Z -->

Review loop converged in 3 rounds: 11 findings fixed (7c6871ae, 9479a351), none rejected, nothing open. CI green on the head commit. Converged, ready to merge.

<!-- comment 2026-12-04T14:04:20.036Z -->

Pull request #544 merged: Feedback triage: link an entry to a card, tick it handled, see only what is new https://github.com/naeemba/dashboard/pull/544
