---
id: 1457bfc6-2d84-482a-9c40-5c0e6529bcd1
title: Ship the licences of JetBrains Mono and Vazirmatn
column: Backlog
order: 87
priority: low
parent: null
createdAt: 2026-12-25T23:37:12.982Z
updatedAt: 2026-12-25T23:37:12.983Z
---

Both fonts are bundled (renderer.ts:2, chat-entries.ts:21, markets-view.ts:1) under the SIL Open Font License, which asks that the licence goes with each copy. The package leaves their LICENSE files behind in node_modules, so every release goes out without them. Once #800 is merged, add JetBrainsMono.txt and Vazirmatn.txt to licences/, which it copies into the resources.

Issue: https://github.com/naeemba/dashboard/issues/805
Review: https://github.com/naeemba/dashboard/pull/800#discussion_r5057696097
