---
id: 0da9d532-3936-467a-ba51-719ab1079343
title: A file link with :line opens the viewer scrolled to that line, highlighted
column: Done
order: 562
priority: medium
parent: null
branch: a-file-link-with-line-opens-the-viewer-scro
pullRequest: 660
createdAt: 2026-12-19T18:39:11.394Z
updatedAt: 2026-12-19T20:39:26.168Z
finishedAt: 2026-12-19T20:39:26.168Z
---

Follow-up to #655 (file links in the Claude screen, stacked on #653, the Explorer). Today a link like src/main/workers/project-brief.ts:55 opens the file at the top, because the Explorer's viewer has no way to scroll to a line. Add it: the viewer's open takes an optional line (and column), scrolls it into view centred, and marks the line briefly. Links from #655, Ctrl+P (#654, if it passes a line) and Explorer all go through the same open. Stack the branch on #655's (file-paths-in-the-claude-screen-s-messages): gh pr create --base that branch, and merge it in again (never rebase) when #655 or #653 get fixes. Leave .dashboard/board alone; CI's board check on stacked PRs is fixed by card 9452d092.

<!-- comment 2026-12-19T19:07:19.885Z -->

Pull request #660 opened: A file link naming a line opens the viewer on it, centred and marked https://github.com/naeemba/dashboard/pull/660

<!-- comment 2026-12-19T19:24:33.233Z -->

Review loop converged, ready to merge after its base: 3 rounds. They made the keyboard row start on the link's line fold, or on the last fold above a top-level line, and fixed one comment-width nit. Nothing was rejected and no person is blocking. Merged the updated base file-paths-in-the-claude-screen-s-messages (#655, with #653's fixes) as cc30e18f with no conflicts. Drawer, chat and main/drawer tests pass (235) and the typecheck passes. On CI, readme and windows pass. The 'checks' job fails on the board-files guard (the stacked-PR diff includes .dashboard/board from the base), which card 9452d092 is to fix. Its test and lint steps did not run in CI.

<!-- comment 2026-12-19T20:39:26.122Z -->

Pull request #660 merged: A file link naming a line opens the viewer on it, centred and marked https://github.com/naeemba/dashboard/pull/660
