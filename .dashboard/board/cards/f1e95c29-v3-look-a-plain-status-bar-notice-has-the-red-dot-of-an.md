---
id: f1e95c29-952f-45e1-ad35-e9698d38319e
title: "v3 look: a plain status bar notice has the red dot of an error"
column: Ship
order: 0
priority: low
milestone: v3
parent: null
branch: v3-look-a-plain-status-bar-notice-has-the-r
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-26T23:46:05.651Z
updatedAt: 2027-01-01T16:42:40.999Z
---

Found in the review of #819. In the v3 look a harmless notice in the status bar gets the same red dot as a failure. Give a plain notice a muted dot: src/renderer/errors/status-error.ts and src/renderer/app/chrome.css.

<!-- comment 2026-12-31T15:22:58.124Z -->

Decided by the person on 2026-12-31: the new look is always on, with no setting, and the old look is dropped (card d9a14654). So this fix is made for the one look, with nothing to keep for a switch that is off. Start this card after d9a14654 is merged.
