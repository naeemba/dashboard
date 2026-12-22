---
id: ef5acba4-2913-41f2-b16b-d51d2420b899
title: "@ file autocomplete in the Claude pane's box"
column: Done
order: 16.074626865671643
priority: high
parent: null
branch: work-board-card-ef5acba4-2913-41f2-b16b-d51
pullRequest: 103
updatedAt: 2026-10-31T22:38:35.367Z
finishedAt: 2026-10-31T22:38:35.367Z
---

Claude Code: typing @ shows fuzzy path suggestions. SDK: file_suggestions control request (sdk.d.ts:4039) is a non-exported type with no Query method, unverified; fallback is listing files ourselves with the repo's fuzzy.ts. Pane: the menu opens only for /, chat-commands.ts:57; @ comes only from drag and drop. Size M.

<!-- comment 2026-10-31T22:13:11.552Z -->

PR #103: @ opens a fuzzy list of git's files (tracked + untracked-not-ignored) over the box; Tab/Enter inserts the mention. SDK file_suggestions has no Query method, so files are listed via git ls-files. Folders not offered.

<!-- comment 2026-10-31T22:38:35.367Z -->

Shipped in PR #103: @ opens a list of the project's files in the Claude pane's box, narrowing as you type; Tab or Enter puts the pick in as an @ mention. Version 2.10.0.
