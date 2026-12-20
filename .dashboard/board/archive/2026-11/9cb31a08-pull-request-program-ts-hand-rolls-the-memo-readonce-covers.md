---
id: 9cb31a08-236f-4b9c-9f27-8f7f01ee83e0
title: pull-request-program.ts hand-rolls the memo readOnce covers
column: Cancelled
order: 37
priority: low
parent: null
createdAt: 2026-11-29T01:04:26.723Z
updatedAt: 2026-11-29T04:16:13.267Z
finishedAt: 2026-11-29T04:16:13.267Z
---

[nit] [out-of-scope] src/main/command/pull-request-program.ts:31-32 hand-rolls a lazy shared promise (asked ??= projectRemote(...)). PR #459 adds readOnce for exactly this; once it lives in its own file, this becomes readOnce(() => projectRemote(project.project)). Cost if left: two spellings of the same memo, and the next one copies whichever it finds first. Issue: https://github.com/naeemba/dashboard/issues/462 Review: https://github.com/naeemba/dashboard/pull/459#discussion_r4729506122

<!-- comment 2026-11-29T04:16:06.819Z -->

Fixed by #459's follow-up: pull-request-program.ts reads its remote through readOnce, and read-once.test.ts fails a new hand-rolled memo.
