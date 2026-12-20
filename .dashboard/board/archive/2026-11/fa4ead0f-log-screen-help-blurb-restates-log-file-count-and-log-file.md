---
id: fa4ead0f-b5f7-40d8-bf61-333eb59ad84e
title: Log screen help blurb restates LOG_FILE_COUNT and LOG_FILE_LIMIT by hand
column: Done
order: 120
priority: low
parent: null
branch: fix-github-issue-148-gh-issue-view-148-comm
pullRequest: 152
updatedAt: 2026-11-01T12:25:50.300Z
finishedAt: 2026-11-01T12:25:50.300Z
---

src/renderer/keys/help.ts:394 says 'five files of 5 MB' while LOG_FILE_COUNT and LOG_FILE_LIMIT live in src/shared/app/log-entry.ts and log-store.ts enforces them. Cost: change either constant and the help dialog keeps promising the old numbers. Fix: export LOG_FILE_LIMIT_SHOWN beside LOG_FILE_LIMIT (as chat-pdf.ts derives PDF_LIMIT_SHOWN) and build the blurb from it and LOG_FILE_COUNT. Issue: https://github.com/naeemba/dashboard/issues/148 Review: https://github.com/naeemba/dashboard/pull/143#discussion_r4435518511

<!-- comment 2026-11-01T12:18:52.307Z -->

PR #152: help blurb built from LOG_FILE_COUNT and new LOG_FILE_LIMIT_SHOWN (tested); log-store comments name the constants; v2.32.13.

<!-- comment 2026-11-01T12:25:50.300Z -->

Shipped in #152: the log screen's help blurb is built from LOG_FILE_COUNT and LOG_FILE_LIMIT.
