---
id: 743103fc-afcd-4cf0-887c-dcb378c020a0
title: Show hook progress in the Claude pane
column: Done
order: 614
priority: low
parent: null
branch: work-board-card-743103fc-afcd-4cf0-887c-dcb
pullRequest: 124
updatedAt: 2026-10-31T23:45:32.491Z
finishedAt: 2026-10-31T23:45:32.491Z
---

Claude Code shows hooks running. SDK: includeHookEvents (sdk.d.ts:1909), hook_* subtypes (5460-5488). Pane: dropped (chat-sessions.ts:115-119). Size S.

<!-- comment 2026-10-31T23:05:43.117Z -->

Shipped in #124: working line names the running hook, a failed hook leaves a folded line with its stderr, success leaves nothing. hook_progress not relayed. Needs app rebuild and a hand check.

<!-- comment 2026-10-31T23:45:32.490Z -->

Shipped in PR #124: the working line names a running hook, and a failed hook leaves a folded line with its output. Version 2.28.0.
