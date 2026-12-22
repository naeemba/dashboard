---
id: 180355a7-0df9-404e-88e8-38f6f03dea2a
title: "Keys: Alt+N and Alt+O on a Claude screen shadow the pane keys bound to them"
column: Doing
order: 3
priority: medium
parent: null
branch: keys-alt-n-and-alt-o-on-a-claude-screen-sha
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-22T13:08:08.860Z
updatedAt: 2026-12-22T13:09:03.258Z
---

Found in #719's review (out of scope there). Like Alt+F before #719, the Claude screen claims Alt+N and Alt+O (chatShadow in src/shared/keys/lookup.ts), so the terminals/pane actions bound to those keys never fire from main or a worker. Move the Claude screen's actions off them as #719 did for fast mode (or make the pane keys win), update help.ts and the docs, with a test pinning each key to the pane action.
