---
id: b70e7641-48fb-4a5f-a0b8-de8c1c6650ac
title: Add a note to a permission Yes in the Claude pane
column: Cancelled
order: 31
priority: low
parent: null
updatedAt: 2026-11-26T10:41:29.472Z
finishedAt: 2026-11-26T10:41:29.472Z
---

Claude Code: Tab adds a note to a yes. Pane: a typed reason exists only on No (chat-permission.ts:55). Whether PermissionResult carries an allow note is unverified; if not, comment on the card and stop without a PR. Size S.

<!-- comment 2026-10-31T22:51:43.326Z -->

Skipped: the SDK cannot carry a note on an allow. In @anthropic-ai/claude-agent-sdk 0.3.312, sdk.d.ts:2585 types PermissionResult allow as {behavior, updatedInput?, updatedPermissions?, toolUseID?, decisionClassification?}; only deny has message. The bundled CLI (claude-agent-sdk-linux-x64/claude) parses the SDK host answer with the same zod object (behavior: literal allow, updatedInput, updatedPermissions, toolUseID, decisionClassification), so an extra field is dropped. Claude Code's own Tab note on a yes is acceptFeedback, read only by its built-in permission dialog, not reachable from canUseTool. No PR opened. Revisit if a later SDK adds a message or feedback field to the allow result.

<!-- comment 2026-11-26T10:41:02.026Z -->

Still blocked: SDK 0.3.316 allow answer has no message field; re-add when it does.
