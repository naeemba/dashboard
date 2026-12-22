---
id: 5f92b3c6-3f1b-4fa2-9948-05e053f3192d
title: "Workers start without the plugins, synced skills and claude.ai connectors no worker used: about 10k tokens off every worker's prefix and 7k off each subagent's"
column: Done
order: 16.800995024875622
priority: high
parent: null
branch: workers-start-without-the-plugins-synced-sk
pullRequest: 587
createdAt: 2026-12-07T14:12:03.069Z
updatedAt: 2026-12-07T14:46:46.700Z
finishedAt: 2026-12-07T14:46:46.700Z
---

Verified token proposal 1 (research card 38caaea8; verifier's report 2026-12-07). Measured with throwaway claude -p runs under /tmp/verify-p1: a worker's prefix is 40,109 tokens; with everything below off it is 25,189.

What each setting removes from the prefix: disableClaudeAiConnectors true (Figma and Claude Docs) 4,440; skillOverrides {"anthropic-skills:<name>": "off"} for the 15 synced skills 3,218; enabledPlugins false for product-tracking-skills@synced 1,326 and for playwright@claude-plugins-official 585. A subagent's prefix went 28,052 to 20,705 with this set off. No worker used any of them in the week measured.

Build:
- In appSessionSettings (src/main/workers/dispatch.ts), for kind === 'worker' only, add to the settings object: enabledPlugins false for product-tracking-skills@synced and playwright@claude-plugins-official, merged with the language-server entries; disableClaudeAiConnectors: true; skillOverrides with "anthropic-skills:<name>": "off" for each name read from ~/.claude/skills/synced/*/manifest.json at start (as languageServerPlugins reads its list; a hard-coded list goes stale).
- The list-building is a module beside language-servers.ts with a test (workflow-rule-2). Unreadable files mean nothing is turned off.
- A setting beside workers.languageServers keeps them on for workers; default off. docs/workers and the README in the same pull request.
- Verify with a claude -p … --output-format stream-json --settings '<the worker settings>' run: its init event lists no claude.ai server, no plugin_playwright tools and no anthropic-skills: or product-tracking-skills: skills, while simplify, the pr skills, codegraph and dashboard remain.

What does not work (do not try): enabledPlugins for anthropic-skills@synced (they are synced skills, not a plugin); CLAUDE_CODE_SYNC_SKILLS=0; --strict-mcp-config with an empty config (removes codegraph and the dashboard server too).

Leave out: mains and hand-started sessions (untouched), Claude in Chrome (chat-chrome.ts turns it on for screens on purpose, and it is the named fallback), and ponytail and superpowers (they change how workers write code; the person decides that separately).

<!-- comment 2026-12-07T14:15:21.495Z -->

Overlap: #585 (card 91b3f472) also edits README.md (the board paragraph) and docs/workers/decisions.md (the pane landed entry); this card touches other blocks of both, so going on.

<!-- comment 2026-12-07T14:21:40.287Z -->

Pull request #587 opened: Workers start without the claude.ai connectors, synced skills and two unused plugins https://github.com/naeemba/dashboard/pull/587

<!-- comment 2026-12-07T14:43:47.282Z -->

Review loop on #587: converged, ready to merge. 2 rounds, 4 findings fixed in a7049ee4, none rejected, no thread open, CI green on the head commit. One change from the card: the synced chrome-browser skill stays on, so 14 of the 15 synced skills are turned off, not 15. The fix also stopped telling workers Playwright is allowed now that it is off for them.

<!-- comment 2026-12-07T14:46:46.669Z -->

Pull request #587 merged: Workers start without the claude.ai connectors, synced skills and two unused plugins https://github.com/naeemba/dashboard/pull/587
