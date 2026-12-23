---
id: 30900643-07d1-46fd-8746-65e94735897f
title: The screenshot script cannot press punctuation keys, so it cannot open the settings screen
column: Backlog
order: 35
priority: low
parent: null
createdAt: 2026-12-23T15:03:54.947Z
updatedAt: 2026-12-23T15:03:54.947Z
---

`keyEvent` in `scripts/performance/calculations.mjs:32` names every single non-digit key `Key<letter>`, so `Ctrl+,` is sent with the code `Key,` and the app ignores it: `node scripts/performance/screenshot.mjs shots/settings.png Ctrl+,` takes a picture of the page behind. Any key on punctuation has the same trouble; sent with the code `Comma`, the settings screen opens. Map the punctuation keys to their codes there, with a case in its test.

Cost: no pull request can take a picture of the settings screen with the one command meant for it.

Issue: https://github.com/naeemba/dashboard/issues/740
Review: https://github.com/naeemba/dashboard/pull/739#discussion_r5034359007
