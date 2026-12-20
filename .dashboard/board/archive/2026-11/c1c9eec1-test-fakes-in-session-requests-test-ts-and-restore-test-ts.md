---
id: c1c9eec1-5b5d-40bc-8028-b10fa6ffa37c
title: Test fakes in session-requests.test.ts and restore.test.ts split pane ids by hand
column: Cancelled
order: 38
priority: low
parent: null
createdAt: 2026-11-29T04:25:13.609Z
updatedAt: 2026-11-29T08:33:50.927Z
finishedAt: 2026-11-29T08:33:50.927Z
---

session-requests.test.ts:455 and :464, and restore.test.ts:46, take a pane id apart with split(':') instead of paneFromId, which #484 moved session-requests-fixture.ts to. Nothing breaks today; a change to the id's spelling would leave three fakes reading ids their own way. Each becomes paneFromId(id).slot / .index. Issue: https://github.com/naeemba/dashboard/issues/486 Review: https://github.com/naeemba/dashboard/pull/484#discussion_r4730011441

<!-- comment 2026-11-29T08:33:38.140Z -->

Fixed by #484: session-requests.test.ts and restore.test.ts read pane ids through paneFromId and workersOfSlot, and pane-id-splits.test.ts fails a new hand split. Issue #486 is closed.
