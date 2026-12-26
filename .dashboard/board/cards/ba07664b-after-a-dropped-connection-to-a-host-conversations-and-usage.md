---
id: ba07664b-169d-49db-9dac-2eb43fa1bde5
title: After a dropped connection to a host, conversations and usage limits are not caught up
column: Backlog
order: 96
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-26T16:15:30.879Z
updatedAt: 2026-12-26T16:15:30.879Z
---

GitHub issue #816, found in the review of #790. When the connection to another host drops and comes back, what changed in between (a conversation's turn, a usage limit) is never read again, so the window shows the old state. Details in the issue: https://github.com/naeemba/dashboard/issues/816
