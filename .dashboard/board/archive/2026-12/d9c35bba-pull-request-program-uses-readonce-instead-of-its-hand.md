---
id: d9c35bba-3c9e-4691-a0a0-7cd94685d03b
title: pull-request-program uses readOnce instead of its hand-rolled lazy promise (#462)
column: Done
order: 703
priority: low
parent: null
branch: pull-request-program-uses-readonce-instead
createdAt: 2026-12-09T11:47:32.677Z
updatedAt: 2026-12-09T14:31:34.282Z
finishedAt: 2026-12-09T14:31:34.282Z
---

GitHub issue #462. Check main first: if already done, comment on the issue, close it and say so.

src/main/command/pull-request-program.ts:31-32 hand-rolls `let asked …; const remote = () => (asked ??= projectRemote(project.project))`. Use `readOnce` (added by #459; move it to a file of its own if it is not already shared): `const remote = readOnce(() => projectRemote(project.project))`. Look for other hand-rolled copies of the same memo and convert them too. The PR says "Closes #462".

<!-- comment 2026-12-09T14:31:07.433Z -->

Already on main (6fbd9b26): readOnce in src/main/app/read-once.ts, used by pull-request-program.ts, with a test failing new hand-rolled memos. Other ??= promises are in-flight shares that clear, not readOnce's job. Closed #462; no PR, no branch commits.
