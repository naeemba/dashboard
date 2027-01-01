---
id: 9548df0f-774a-4b2c-86e2-b6c3c0275cf8
title: With no $SHELL, the pane host starts with the default shell the panes fall back to
column: Cancelled
order: 54
priority: low
milestone: v3
parent: null
createdAt: 2026-12-25T22:22:19.615Z
updatedAt: 2027-01-01T17:04:22.373Z
finishedAt: 2027-01-01T17:04:22.373Z
---

Follow-up of #797. Without $SHELL the pane host does not start and the app says so, while a pane falls back to a default shell. Use the same fallback for the host, so shells outlive a restart there too.

<!-- comment 2027-01-01T17:04:15.580Z -->

Cancelled on the person's word, 2027-01-01, after judging every open bug against main. True, but a normal desktop login sets SHELL, and the app says why the host did not start.
