---
id: c9eac15e-0786-4772-a560-17d7cd61118b
title: pr wait, a land that survives network blips, and commands across a version gap
column: Done
order: 16.5273631840796
priority: high
parent: null
branch: pr-wait-a-land-that-survives-network-blips
pullRequest: 357
createdAt: 2026-11-24T10:58:32.647Z
updatedAt: 2026-11-24T12:27:36.282Z
finishedAt: 2026-11-24T12:27:36.282Z
---

Retro 2026-11-24, src/main/command/pull-request-cli.ts and the command's version check. (1) pr wait <n>: land's watch of the head's checks without the merge; 8 of 9 new-crm workers and the openwrt ones hand-rolled sleep + gh run view loops, one died on a TLS timeout. Name it in the work-card skill and the pr-loop finish. (2) land gave up on 'lost gh's answer twice … TLS handshake timeout' and 'error connecting to api.github.com': retry with backoff for minutes. (3) land's last line is 'merged <sha>' or 'conflicts with main: <files>' so main needn't run gh pr view after every land (4 times in openwrt); on conflicts, say so in a form main can relay to the worker. (4) After an install, 'pane list' and 'pane release' refused with 'this command is v2.54.0… running Dashboard is v2.53.0 — restart'; main lost its panes until a restart. Let reads and release work across a minor-version gap, refuse only what really changed.

<!-- comment 2026-11-24T11:58:08.262Z -->

Pull request #357 opened: pr wait, a land that survives network blips, and commands across a version gap https://github.com/naeemba/dashboard/pull/357

<!-- comment 2026-11-24T12:20:11.193Z -->

PR #357 review loop: converged, ready to merge. 2 rounds (floor-addressed). Merged main in first (conflicts in pull-request-program.ts, work-card-skill.ts resolved by hand). Round 1 fixed 6 findings in bb71824f (conflicts read on the project's remote, gh's own lines read for a network error). Round 2 fixed 3 low threads: lost CI-presence read says so and says run again (a512651f), one shared GitPort (ea2720fa), docs wording on merge retries (8300fef3); final check accepted all three. Nothing open. CI: 3/3 checks pass on head 8300fef3. No design change from the card.

<!-- comment 2026-11-24T12:27:36.263Z -->

Pull request #357 merged: pr wait, a land that survives network blips, and commands across a version gap https://github.com/naeemba/dashboard/pull/357
