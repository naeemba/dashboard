---
id: f1e95c29-952f-45e1-ad35-e9698d38319e
title: "v3 look: a plain status bar notice has the red dot of an error"
column: Backlog
order: 98
priority: low
milestone: v3
parent: null
createdAt: 2026-12-26T23:46:05.651Z
updatedAt: 2026-12-26T23:46:05.651Z
---

Found in the review of #819. In the v3 look a harmless notice in the status bar gets the same red dot as a failure. Give a plain notice a muted dot: src/renderer/errors/status-error.ts and src/renderer/app/chrome.css.
