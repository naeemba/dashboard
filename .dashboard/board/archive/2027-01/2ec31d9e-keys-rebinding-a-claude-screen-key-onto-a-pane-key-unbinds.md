---
id: 2ec31d9e-95d4-43fe-87c6-3fb9675fdcc0
title: "Keys: rebinding a Claude-screen key onto a pane key unbinds the pane key instead of hiding it"
column: Cancelled
order: 64
priority: low
parent: null
createdAt: 2026-12-22T13:13:51.319Z
updatedAt: 2027-01-01T17:07:13.877Z
finishedAt: 2027-01-01T17:07:13.877Z
---

Follow-up from #722. Today a Claude-screen action rebound in settings onto a pane key hides that pane key on every Claude screen (chatShadow); the settings screen only warns. Make it behave like other clashing keys (the rebind takes the key, the pane action is unbound and says so), then delete the hiding mechanism. Also covers settings files that already bind claude-new/claude-unfold/claude-fast to Alt+N/O/F. Test in the keys modules; help and docs.

<!-- comment 2027-01-01T17:07:06.287Z -->

Cancelled on the person's word, 2027-01-01, after judging every open bug against main. Works this way on purpose (docs/keys/README.md), and the settings screen names the clash as you make it.
