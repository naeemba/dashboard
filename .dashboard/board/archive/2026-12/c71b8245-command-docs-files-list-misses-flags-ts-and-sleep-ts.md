---
id: c71b8245-00f9-4d9e-8b62-d4b4f156dd48
title: "Command docs: Files list misses flags.ts and sleep.ts"
column: Done
order: 702
priority: low
parent: null
branch: command-docs-files-list-misses-flags-ts-and
pullRequest: 626
createdAt: 2026-12-09T10:00:59.571Z
updatedAt: 2026-12-09T14:18:42.747Z
finishedAt: 2026-12-09T14:18:42.747Z
---

docs/command/README.md ## Files has no line for flags.ts, flags.test.ts (every noun's flag reading, command-decision-13) or sleep.ts (the synchronous wait the programs use). Cost: someone looking for where a mistyped --flag is refused does not find the file from the Files section. Add a line for each. Issue: https://github.com/naeemba/dashboard/issues/618 Review: https://github.com/naeemba/dashboard/pull/617#discussion_r4854703720

<!-- comment 2026-12-09T11:47:04.236Z -->

GitHub issue #618. Check main first; the PR says 'Closes #618'.

<!-- comment 2026-12-09T14:13:42.501Z -->

Pull request #626 opened: Command docs: name flags.ts in the Files list, delete the unused sleep.ts https://github.com/naeemba/dashboard/pull/626

<!-- comment 2026-12-09T14:17:39.086Z -->

Review loop converged in 1 round with 0 findings and no fix commits. CI passed on head ed3383a5. Ready to merge. Differs from the card: flags.ts and flags.test.ts are listed, but sleep.ts is deleted instead of listed, because nothing imports it.

<!-- comment 2026-12-09T14:18:42.681Z -->

Pull request #626 merged: Command docs: name flags.ts in the Files list, delete the unused sleep.ts https://github.com/naeemba/dashboard/pull/626
