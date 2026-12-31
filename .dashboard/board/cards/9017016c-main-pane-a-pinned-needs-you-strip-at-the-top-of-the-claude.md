---
id: 9017016c-ff7c-4fb2-85cf-47b87d302aa3
title: "Main pane: a pinned 'Needs you' strip at the top of the Claude screen"
column: Ship
order: 2
priority: medium
parent: null
branch: main-pane-a-pinned-needs-you-strip-at-the-t
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-22T11:21:11.511Z
updatedAt: 2026-12-31T09:05:39.961Z
---

Part of the main-pane summary view (research comment on card b5bdf4ea: concepts, mockups, sources). The user decided 2026-12-22: the summary view is the default, the choice remembered per screen. Step 4. A strip above the conversation listing this project's needs-you items (src/shared/manager/needs-you.ts) plus main's open question, each walkable and Enter going to it. If main's last reply ends with a 'Decision:' block, show it too, but the strip must work without one (only this user's own setup makes main write it). Leaves when empty. Keyboard first, help (keys-rule-2), rule in a module with a test. Docs: docs/chat/README.md.
