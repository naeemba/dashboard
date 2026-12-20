---
id: 8f5787fa-cfbc-4044-84f2-faafdcccd8fb
title: Review all of a session's edits in the Claude pane, like /diff
column: Done
order: 86
priority: medium
parent: null
branch: work-board-card-8f5787fa-cfbc-4044-84f2-faa
pullRequest: 111
updatedAt: 2026-10-31T23:03:31.722Z
finishedAt: 2026-10-31T23:03:31.722Z
---

Claude Code: /diff opens a review of all edits. SDK: none; /diff sent as a prompt likely answers "not available", unverified. Build from the session's Edit/Write calls or git diff of the cwd. If not feasible, comment on the card and stop without a PR. Size M.

<!-- comment 2026-10-31T22:34:19.924Z -->

Shipped /diff as the screen's own command, built from the session's Edit/Write/MultiEdit calls that worked (src/chat-diff.ts), grouped by file. PR #111.

<!-- comment 2026-10-31T23:03:31.722Z -->

Shipped in PR #111: /diff reviews every file changed in the conversation. Merged after 3 review rounds.
