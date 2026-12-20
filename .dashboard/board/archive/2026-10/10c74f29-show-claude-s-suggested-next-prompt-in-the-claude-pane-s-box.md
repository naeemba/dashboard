---
id: 10c74f29-5a69-4e57-84aa-5ac7593c182b
title: Show Claude's suggested next prompt in the Claude pane's box
column: Done
order: 73
priority: medium
parent: null
branch: work-board-card-10c74f29-5a69-4e57-84aa-5ac
pullRequest: 101
updatedAt: 2026-10-31T22:14:36.634Z
finishedAt: 2026-10-31T22:14:36.634Z
---

Turn on promptSuggestions: true in the chat session's query options (chat-sessions.ts). The session then emits a prompt_suggestion message (SDKPromptSuggestionMessage, sdk.d.ts:5898) after each turn's result. Hold the suggestion in the transcript; clear it on a new turn, a sent prompt or a reset (decision module plus test). Draw it as grey placeholder text in the empty box, like Claude Code; Tab accepts it into the box, typing replaces it. New key goes in actions.ts and help.ts. None arrives on the first turn, in plan mode, after an API error, near the usage limit, or with promptSuggestionEnabled: false in settings.json.

<!-- comment 2026-10-31T22:14:36.634Z -->

Shipped in PR #101: the session turns on prompt suggestions, the pane holds the latest one and draws it as grey placeholder text in an empty box; Tab accepts it, typing replaces it, a new turn or reset clears it.
