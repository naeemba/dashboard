---
id: 73983fd0-a70f-46d0-beea-361c4303e058
title: "Board: choose which fields each card shows, from an eye icon on the top row"
column: Done
order: 800
priority: medium
milestone: v3
parent: null
branch: board-choose-which-fields-each-card-shows-f
pullRequest: 807
assignee: Naeem Baghi
agent: terminal 8
createdAt: 2026-12-23T19:19:48.452Z
updatedAt: 2026-12-26T00:40:28.331Z
finishedAt: 2026-12-26T00:39:45.143Z
---

The owner wants to choose which fields show on each card on the board.

- An eye icon at the right end of the board's top row (after search, sort and filter) opens a checklist of the card's fields: priority, milestone, branch, pull request with checks, worked by, age, comment count and subtasks. The title is always shown.
- One choice covers the whole board, not each column. It is kept per project in the window's storage, like the milestone view, so nothing is written into the project.
- Keyboard: the checklist is a list the arrows walk with Space or Enter to toggle, the icon has a key in `src/shared/keys/actions.ts`, and help is updated (keys-rule-2).
- Build it on the base parts from "Base UI parts: spacing tokens, field row, select, editable text, chip, button" (icon button, checklist menu).
- `card-item.ts` draws only the chosen fields. Keep the decision of which fields to draw in a module with a test.

<!-- comment 2026-12-23T19:22:05.346Z -->

The owner confirmed on 2026-12-23: one visibility choice for the whole board.

<!-- comment 2026-12-23T19:48:06.722Z -->

Approved on 2026-12-23: field visibility lives under a labelled Display button on the top row, as Linear does, instead of an eye icon.

<!-- comment 2026-12-26T00:12:37.208Z -->

Pull request #807 opened: Choose the fields every board card shows, from a Display button https://github.com/naeemba/dashboard/pull/807

<!-- comment 2026-12-26T00:13:22.037Z -->

Pull request #807 opened: Choose the fields every board card shows, from a Display button https://github.com/naeemba/dashboard/pull/807

<!-- comment 2026-12-26T00:38:53.752Z -->

Review loop on #807 converged, ready to merge: 2 rounds, 5 findings fixed (1 medium, 1 low, 3 nits), 0 rejected, nothing open. CI passed on the head commit a27af6e7a. No round changed what the card asked for.

<!-- comment 2026-12-26T00:39:45.053Z -->

Pull request #807 merged: Choose the fields every board card shows, from a Display button https://github.com/naeemba/dashboard/pull/807

<!-- comment 2026-12-26T00:40:28.239Z -->

Pull request #807 merged: Choose the fields every board card shows, from a Display button https://github.com/naeemba/dashboard/pull/807
