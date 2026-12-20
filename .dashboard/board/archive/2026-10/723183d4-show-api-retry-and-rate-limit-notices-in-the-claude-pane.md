---
id: 723183d4-7a4c-4208-ba34-e8b134bf0caf
title: Show API retry and rate-limit notices in the Claude pane
column: Done
order: 87
priority: medium
parent: null
branch: work-board-card-723183d4-7a4c-4208-ba34-e8b
pullRequest: 120
updatedAt: 2026-10-31T23:06:20.043Z
finishedAt: 2026-10-31T23:06:20.043Z
---

Claude Code shows retry and limit warnings. SDK: SDKAPIRetryMessage (sdk.d.ts:3680), rate_limit events. Pane: dropped before relay (chat-sessions.ts:119); retries are silent. Size S.

<!-- comment 2026-10-31T22:56:12.225Z -->

PR #120: api_retry prints a notice (status, wait, attempt n of m); rate_limit_event relayed only for allowed_warning/rejected, shown once per text (limit name, reset time). Percentage left out: CLI emits one event per rounded percentage move.

<!-- comment 2026-10-31T23:06:20.043Z -->

Shipped in PR #120: API retry and rate-limit notices in the thread. Merged with main, version 2.19.0.
