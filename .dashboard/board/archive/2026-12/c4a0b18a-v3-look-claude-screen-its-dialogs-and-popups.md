---
id: c4a0b18a-fcc7-4863-84e4-ae2c9fdd65d8
title: "v3 look: Claude screen, its dialogs and popups"
column: Done
order: 815
priority: high
milestone: v3
parent: null
branch: v3-look-claude-screen-its-dialogs-and-popup
pullRequest: 820
assignee: Naeem Baghi
agent: terminal 8
createdAt: 2026-12-23T20:07:25.408Z
updatedAt: 2026-12-27T00:55:23.035Z
finishedAt: 2026-12-27T00:55:00.581Z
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

<!-- comment 2026-12-26T23:35:23.161Z -->

Pull request #820 opened: The Claude screen, its popups and sheets in the v3 look https://github.com/naeemba/dashboard/pull/820

<!-- comment 2026-12-26T23:36:00.353Z -->

Pull request #820 opened: The Claude screen, its popups and sheets in the v3 look https://github.com/naeemba/dashboard/pull/820

<!-- comment 2026-12-27T00:41:27.084Z -->

Review loop on #820 converged after 5 rounds: 14 findings fixed, 0 rejected. CI is green on 21d5ef00b, ready to merge. That commit merges main in (5 conflicts) and came after the last review round. Behaviour that changed beyond the look: with v3 on, short panes hide the task strip and the task key says so and picks nothing; with either look, the box gets the keyboard when the last task leaves the strip. Not checked in the app: the task strip giving way to comment chips. An attached image cutting the foot in a short pane is left to #824.

<!-- comment 2026-12-27T00:55:00.502Z -->

Pull request #820 merged: The Claude screen, its popups and sheets in the v3 look https://github.com/naeemba/dashboard/pull/820

<!-- comment 2026-12-27T00:55:22.877Z -->

Pull request #820 merged: The Claude screen, its popups and sheets in the v3 look https://github.com/naeemba/dashboard/pull/820
