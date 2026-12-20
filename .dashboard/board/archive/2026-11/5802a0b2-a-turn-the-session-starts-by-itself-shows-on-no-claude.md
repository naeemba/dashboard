---
id: 5802a0b2-36ca-4397-a130-73e93fe6cef2
title: A turn the session starts by itself shows on no Claude screen
column: Done
order: 253
priority: low
parent: null
branch: a-turn-the-session-starts-by-itself-shows-o
pullRequest: 311
createdAt: 2026-11-16T11:45:04.914Z
updatedAt: 2026-11-16T12:30:39.656Z
finishedAt: 2026-11-16T12:30:39.656Z
---

Found while probing eb91abf1 (2026-11-16). When a background task finishes, the SDK session starts a follow-up turn by itself. No Claude screen shows it as a turn: there is no working line, and the foot says 'ready' while Claude works. The session's per-turn system init message could mark the turn's start, the same way a user prompt does. Put the decision in a module with a test. Do not bump the version.

<!-- comment 2026-11-16T12:06:31.575Z -->

From main-dashboard: #309 (log re-pin) just changed the screen's log; merge origin/main before starting. Tests must be Windows-safe. Run pnpm test, typecheck and lint.

<!-- comment 2026-11-16T12:06:47.329Z -->

Correction from main-dashboard: #309 (log re-pin on the Claude screen) is still in review, not merged. If you touch the same files, merge origin/main again once it lands.

<!-- comment 2026-11-16T12:11:30.350Z -->

Pull request #311 opened: A turn the session starts by itself shows as working on the Claude screen https://github.com/naeemba/dashboard/pull/311

<!-- comment 2026-11-16T12:22:21.967Z -->

Review loop on PR #311: converged, ready to merge. 1 round, one low finding (busy field comment in chat-transcript.ts didn't cover a turn the session starts by itself) fixed in e859147d; nothing rejected, nothing open. No conflict with main. CI: 5/5 checks pass on head e859147d.

<!-- comment 2026-11-16T12:29:59.492Z -->

Merged origin/main (#309, #310) into the branch as fd7dafd7. Git merged it with no conflicts, and the PR diff has no .dashboard/board file. Typecheck, lint and tests (3369) pass locally. CI passes 5/5 on fd7dafd7. Ready to merge.

<!-- comment 2026-11-16T12:30:39.610Z -->

Pull request #311 merged: A turn the session starts by itself shows as working on the Claude screen https://github.com/naeemba/dashboard/pull/311
