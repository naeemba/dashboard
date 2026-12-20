---
id: 98617c32-fe64-4278-bb98-62727f324f31
title: "The markdown width check can rewrap: a --fix the failure line names"
column: Done
order: 502
priority: low
parent: null
branch: the-markdown-width-check-can-rewrap-a-fix-t
pullRequest: 597
createdAt: 2026-12-07T13:44:23.907Z
updatedAt: 2026-12-07T15:34:41.598Z
finishedAt: 2026-12-07T15:34:41.598Z
---

The pre-commit markdown check failed four commits in a row as a worker hand-wrapped one line and pushed the overflow to the next ("docs/board/README.md:60 101 columns, over 100", then :61 117, :62 120, :63 124), then wrote its own textwrap snippet. scripts/markdown-width.mjs already says "rewrapping by hand is a round a machine could have saved".

Wanted: a rewrap (`pnpm lint:markdown --fix <file>` or the script's own flag) that reflows the paragraph to 100 columns, keeps inline code spans whole, leaves tables, code blocks and lists' structure alone, and is named in the failure line. Tests on the reflow.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-07T15:07:41.843Z -->

Pull request #597 opened: The markdown width check rewraps: --fix, named in each long line it prints https://github.com/naeemba/dashboard/pull/597

<!-- comment 2026-12-07T15:34:02.385Z -->

Review loop converged, ready to merge. 2 rounds, 6 findings addressed (d51bf769, a03c4470, ebacc097), none rejected, none open. CI green on the head commit.

<!-- comment 2026-12-07T15:34:41.565Z -->

Pull request #597 merged: The markdown width check rewraps: --fix, named in each long line it prints https://github.com/naeemba/dashboard/pull/597
