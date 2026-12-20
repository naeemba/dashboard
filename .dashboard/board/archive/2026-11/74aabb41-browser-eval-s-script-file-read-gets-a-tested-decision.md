---
id: 74aabb41-5ee1-4154-aef2-2df9293b6ee7
title: browser eval's script-file read gets a tested decision
column: Done
order: 313
priority: medium
parent: null
branch: browser-eval-s-script-file-read-gets-a-test
pullRequest: 386
createdAt: 2026-11-26T09:56:15.018Z
updatedAt: 2026-11-26T10:27:34.593Z
finishedAt: 2026-11-26T10:27:34.593Z
---

GitHub issue #371 (gh issue view 371); the PR body says Closes #371. The eval branch of src/main/browser/browser-program.ts reads the script file and refuses when it can't be read, with no test (pnpm check lists the file as untested; workflow-rule-2). Move that decision into a pure function in browser-cli.ts with a test.

<!-- comment 2026-11-26T10:05:34.006Z -->

Pull request #386 opened: browser eval's script-file read gets a tested decision https://github.com/naeemba/dashboard/pull/386

<!-- comment 2026-11-26T10:26:12.578Z -->

Converged, ready to merge. pr-loop ran 1 round (floor-addressed): 3 findings at or below low; fixed 2 (06a8bb35 narrows evalRequest's success type to the eval request, c7b89821 removes the blank line splitting docs/browser/history.md's list), rejected 1 low ({ file, ...rest } fails no-unused-vars; a future eval flag adds its field to the evalRequest test fixture). Final check accepted both. No conflict with main. CI passed on c7b89821. The card's ask (pure, tested evalRequest in browser-cli.ts) unchanged.

<!-- comment 2026-11-26T10:27:34.538Z -->

Pull request #386 merged: browser eval's script-file read gets a tested decision https://github.com/naeemba/dashboard/pull/386
