---
id: b5c421be-0113-4952-beec-d1dbf18eb3b9
title: "[Improve] Main starts fewer programs, and none of them holds the window"
column: Ship
order: 3
priority: high
milestone: v3
parent: null
branch: improve-main-starts-fewer-programs-and-none
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-30T14:29:05.659Z
updatedAt: 2026-12-30T14:30:22.209Z
---

- Now: 12% of the main process's work is starting programs such as git. The longest freezes, 0.25 to 0.4 s each, are single starts while the main process is large (340 to 505 MB).
- Not known: who asks for the starts. The callers are async, so the recording does not show them.
- Better, in this order:
  1. Count on a test copy with several projects and worktrees which programs start, how often and for whom.
  2. Drop the repeated starts.
  3. If starts still hold the main process, start them from a helper process.
- Done when: the same test shows fewer starts, and no start holds the main process for over 50 ms, with before and after numbers in `docs/performance/history.md`.
- Where: the shared exec helper used by `git()` in `src/main/app/git.ts`
- Found in: a 20-minute CPU recording of the installed app at v3.0.0-alpha.2 with real projects, on 2026-12-30. The main process was busy 8.9% of the time.
