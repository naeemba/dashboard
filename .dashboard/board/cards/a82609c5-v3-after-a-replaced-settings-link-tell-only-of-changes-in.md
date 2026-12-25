---
id: a82609c5-7694-4c1a-9ea7-3c7f3ebbb5fa
title: "v3: after a replaced settings link, tell only of changes in places the agent can write"
column: Backlog
order: 62
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-25T10:38:54.161Z
updatedAt: 2026-12-25T10:38:54.162Z
---

Found while building 12193329 (#775). After a commit replaces a settings link, the look behind it (#770, src/main/sandbox/settings-behind.ts) also tells of changes in places the agent cannot write. So a skill the person installs in their own folder meanwhile can be told as if an agent had done it. #775 has the rule for places the agent can write: use that one, not a second copy. Start after #775 is merged.
