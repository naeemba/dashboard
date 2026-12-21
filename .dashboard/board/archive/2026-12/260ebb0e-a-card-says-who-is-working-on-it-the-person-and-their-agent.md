---
id: 260ebb0e-45e8-41d4-9a2f-54e628a94d85
title: "A card says who is working on it: the person and their agent"
column: Done
order: 588
priority: medium
parent: null
branch: a-card-says-who-is-working-on-it-the-person
pullRequest: 689
createdAt: 2026-12-21T14:16:35.571Z
updatedAt: 2026-12-21T15:12:19.996Z
finishedAt: 2026-12-21T15:11:41.955Z
---

Benyamin asked (2026-12-21): the board is shared through the repository (naeemba and Benyamin both work it, each with their own Dashboard and agents), and nobody can see who is working which card. Add an assignee to a card:
- the person whose Dashboard took it (git user name, or a setting), and the agent working it (main or the worker's session/pane name);
- set automatically when a card is shipped or a worker starts on it, cleared or kept when it lands (decide); set by hand with board set --assignee and from the board view, keyboard first;
- shown on the card in the board view and in board list / board show;
- a ship of a card someone else is working is refused, or warns, explained where it is decided (errors-rule-1).
Cards are files in .dashboard/board/ written only through board.ts and board-store.ts (board-rule-1); old cards without the field still read. Update docs/board README and the help dialog if a key changes.

<!-- comment 2026-12-21T14:30:19.926Z -->

Pull request #689 opened: A card says who is working it: the person and their agent https://github.com/naeemba/dashboard/pull/689

<!-- comment 2026-12-21T14:30:42.088Z -->

Pull request #689 opened: A card says who is working it: the person and their agent https://github.com/naeemba/dashboard/pull/689

<!-- comment 2026-12-21T15:11:41.891Z -->

Pull request #689 merged: A card says who is working it: the person and their agent https://github.com/naeemba/dashboard/pull/689

<!-- comment 2026-12-21T15:12:19.953Z -->

Pull request #689 merged: A card says who is working it: the person and their agent https://github.com/naeemba/dashboard/pull/689
