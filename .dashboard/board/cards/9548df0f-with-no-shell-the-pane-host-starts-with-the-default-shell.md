---
id: 9548df0f-774a-4b2c-86e2-b6c3c0275cf8
title: With no $SHELL, the pane host starts with the default shell the panes fall back to
column: Backlog
order: 78
priority: low
milestone: v3
parent: null
createdAt: 2026-12-25T22:22:19.615Z
updatedAt: 2026-12-25T22:22:19.616Z
---

Follow-up of #797. Without $SHELL the pane host does not start and the app says so, while a pane falls back to a default shell. Use the same fallback for the host, so shells outlive a restart there too.
