---
id: 71fd6f1f-4a5e-4af3-a94e-41cc285ec47e
title: Contain failures so one broken part cannot stop the app launching
column: Done
order: 54
priority: medium
parent: null
branch: contain-failures-so-one-broken-part-cannot
pullRequest: 61
createdAt: 2026-09-20T10:51:49.751Z
updatedAt: 2026-09-22T15:22:40.583Z
finishedAt: 2026-09-22T15:22:40.583Z
---

Add error handling across the app so something broken does not break the whole app. The app should still launch, with some parts degraded, instead of failing outright.
