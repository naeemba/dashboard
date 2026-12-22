---
id: cb8ff4a0-49d5-4696-ab2c-e18197c11484
title: "Remote host: the mac as a second screen of the laptop's session"
column: Done
order: 16.044776119402986
priority: high
parent: null
branch: remote-host
pullRequest: 82
createdAt: 2026-10-28T10:41:41.907Z
updatedAt: 2026-10-28T14:57:21.561Z
finishedAt: 2026-10-28T14:57:21.561Z
---

Spec: docs/superpowers/specs/2026-10-28-remote-host-design.md. The laptop app listens on a websocket; the mac app connects from the Ctrl+S picker and relays the bridge. One session, two screens.

<!-- comment 2026-10-28T12:27:07.273Z -->

PR #82 open: websocket host and client, channel table, project list owned by main, pane rings, per-screen sizes, picker rows, settings. Hand check with two instances still owed.

<!-- comment 2026-10-28T14:57:21.561Z -->

Shipped in PR #82: the laptop hosts its session over a websocket and another Dashboard joins from Ctrl+S as a second screen.
