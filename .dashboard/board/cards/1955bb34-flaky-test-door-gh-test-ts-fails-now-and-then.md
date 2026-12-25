---
id: 1955bb34-46d6-4e72-a5a3-53d3b177dc67
title: "Flaky test: door-gh.test.ts fails now and then"
column: Backlog
order: 61
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-25T10:37:09.514Z
updatedAt: 2026-12-25T10:37:09.515Z
---

Seen while building stage 2.9 (#774), which does not touch that code: src/main/door/door-gh.test.ts failed in one full run and passed in the next. It runs the real sandbox, so CI skips part of it. Find which case and why (a time limit under load, or a real race in the door), then fix the cause rather than raise the limit. #772 changes the same files: start after it is merged.
