---
id: 11bcffb5-3979-4f45-8102-bcb21a425457
title: "budget verb: 7-day usage against a cap set once"
column: Done
order: 236
priority: medium
parent: null
branch: budget-verb-7-day-usage-against-a-cap-set-o
pullRequest: 296
createdAt: 2026-11-16T08:19:32.397Z
updatedAt: 2026-11-16T09:21:56.543Z
finishedAt: 2026-11-16T09:21:56.543Z
---

A `budget` verb that reads the 7-day usage against a cap the user sets once.

Source: since dotfiles 37d4807, the user's statusline writes ~/.claude/usage-7d.json as {"usedPercentage": <number>, "at": "<ISO time>"} every time it renders. #295 left budget out for lack of a source, and this file is that source.

Want:
- `budget` prints the used %, the cap and how old the reading is. It exits 0 under the cap and 1 at or over it, so a long unattended loop can stop itself. Usage like "don't go over 74%" is set once, not restated.
- The cap is a setting (for example `budget.weeklyCap`, a percentage) shown on the settings screen. `budget --cap <n>` sets it.
- A missing file, a broken file, or a reading older than a threshold says so plainly and exits 2. The statusline only writes while some session is rendering, so a stale reading must not count as "under the cap".
- The decision (under, over or unknown) goes in its own module with a test.
- Main's prompt and the usage text name it next to pane finish and pr land.
- Docs and help change with it. Do not bump the version.

<!-- comment 2026-11-16T08:37:07.273Z -->

Pull request #296 opened: budget verb: 7-day usage against a cap set once https://github.com/naeemba/dashboard/pull/296

<!-- comment 2026-11-16T09:05:59.876Z -->

Converged, ready to merge. Added the app-side writer of ~/.claude/usage-7d.json (cf6fe9df): each Claude screen's measure records the 7-day figure from usage_EXPERIMENTAL, at most once a minute, from src/main/usage/weekly-usage-file.ts with a test; no extra model request; if the call changes the file goes stale and budget exits 2. Review loop: floor-addressed in 2 rounds, conflict in the card file resolved by merging main. Round 1 fixed 6 findings, round 2 fixed 4 low/nit ones with no re-review after: dangling settings symlink, cap checked twice, remote-host docs, comment reflow. All 5 CI checks pass on head c6039ce7. Nothing blocked on a person.

<!-- comment 2026-11-16T09:21:56.512Z -->

Pull request #296 merged: budget verb: 7-day usage against a cap set once https://github.com/naeemba/dashboard/pull/296
