---
id: de421922-68e6-41ca-a6d8-36590d75703d
title: "Audit 13: delete the CLAUDE.md rules the audit moved or found already enforced"
column: Done
order: 16.388059701492537
priority: high
parent: null
createdAt: 2026-11-09T15:32:56.580Z
updatedAt: 2026-11-09T19:42:34.627Z
finishedAt: 2026-11-09T19:42:34.627Z
---

After cards 1-12: delete each moved rule from CLAUDE.md (or cut it to its judgement half), and the already-enforced ones: workflow-rule-4, processes-rule-1, processes-rule-2, app-rule-2 (put the src/shared advice in the eslint message). Hard-rules entries become decisions.

From the CLAUDE.md audit, docs/workflow/claude-md-audit.md (card fad098f2). The rule stays in CLAUDE.md until card 13 deletes it.

<!-- comment 2026-11-09T15:42:27.744Z -->

Review of #270: for each rule eslint carries (app-rule-2, workflow-rule-4, errors-rule-1 after card 1), keep one line in CLAUDE.md, never an eslint-disable for it; nothing refuses an inline disable.
