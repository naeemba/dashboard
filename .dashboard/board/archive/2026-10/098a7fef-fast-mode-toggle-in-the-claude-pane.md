---
id: 098a7fef-37c6-47ee-954e-6ff3d4047a9d
title: Fast mode toggle in the Claude pane
column: Done
order: 617
priority: low
parent: null
branch: work-board-card-098a7fef-37c6-47ee-954e-6ff
pullRequest: 121
updatedAt: 2026-10-31T23:59:00.180Z
finishedAt: 2026-10-31T23:59:00.180Z
---

Claude Code: /fast and Alt+O. SDK: unverified, likely applyFlagSettings. Alt+O is already unfold in the pane (actions.ts:544), so pick another key. If the SDK cannot do it, comment on the card and stop without a PR. Size S.

<!-- comment 2026-10-31T22:58:57.781Z -->

SDK can do it: applyFlagSettings({ fastMode }). Shipped in PR #121: /fast and Alt+F toggle fast mode, replayed on restart, foot shows '· fast'. Not read yet: fast_mode_state when unavailable.

<!-- comment 2026-10-31T23:59:00.180Z -->

Shipped in PR #121: /fast and Alt+F toggle fast mode; the foot shows fast beside the model; the choice replays on a new session. Review loop: 3 rounds, 6 threads fixed.
