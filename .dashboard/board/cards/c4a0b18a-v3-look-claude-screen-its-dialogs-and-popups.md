---
id: c4a0b18a-fcc7-4863-84e4-ae2c9fdd65d8
title: "v3 look: Claude screen, its dialogs and popups"
column: Doing
order: 3
priority: high
milestone: v3
parent: null
branch: v3-look-claude-screen-its-dialogs-and-popup
assignee: Naeem Baghi
agent: terminal 8
createdAt: 2026-12-23T20:07:25.408Z
updatedAt: 2026-12-26T23:28:11.324Z
---

Move these screens onto the base parts and tokens from a8c7f3db (#744), behind `appearance.v3`. With the setting off they look exactly as today.

## Screens

- Conversation, composer, foot row, task strip
- Agents, workflows, history, rewind, MCP, jobs, export, context and usage

## Follow

- The approved mockup and Linear measurements: https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup
- Behaviour and keys stay as they are; this card changes the look only.
- Before and after screenshots in the PR, dark and light, from `scripts/performance/screenshot.mjs`.

<!-- comment 2026-12-26T23:28:11.324Z -->

From 3e9ea465: its branch v3-look-shared-dialogs-help-and-notices styles every searchOverlay list in the v3 look by its .search-list, the chat's history, rewind, MCP, export and model lists included. No need to add those names to dialogs-v3.css here.
