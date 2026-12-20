---
id: d9c6625c-941c-43d7-8784-06f3f4a043a1
title: Use ranked in pickerRows, modelRows and rewindRows instead of hand-rolled fuzzy ranking
column: Done
order: 117
priority: low
parent: null
branch: fix-github-issue-119-gh-issue-view-119-comm
pullRequest: 146
updatedAt: 2026-11-01T12:21:43.452Z
finishedAt: 2026-11-01T12:21:43.452Z
---

pickerRows (src/picker.ts), modelRows (src/chat-commands.ts) and rewindRows (src/chat-rewind.ts) re-spell the score, filter and stable sort that ranked in src/fuzzy.ts already does; effortRows uses it. Cost: a change to how ranked breaks ties reaches /effort but not the picker, /model or /rewind, so the lists drift apart. Each becomes one ranked(...) call (rewindRows over [...points].reverse()). Issue: https://github.com/naeemba/dashboard/issues/119 Review: https://github.com/naeemba/dashboard/pull/117#discussion_r4433600528

<!-- comment 2026-11-01T12:05:04.121Z -->

GitHub issue #119. Working on branch fix-github-issue-119-gh-issue-view-119-comm.

<!-- comment 2026-11-01T12:09:38.318Z -->

PR #146: pickerRows, modelRows and rewindRows now call ranked; ranked returns early for an empty query. resumeRows, chat-mentions and card-search still score by hand, out of scope.

<!-- comment 2026-11-01T12:21:43.452Z -->

Shipped in PR #146: the project picker, /model and /rewind rank with ranked; a blank query scores nothing (pinned by test). Merged with main at 2.32.14.
