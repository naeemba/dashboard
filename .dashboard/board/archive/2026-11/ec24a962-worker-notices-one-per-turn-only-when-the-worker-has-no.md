---
id: ec24a962-c3fb-4502-950b-84b60353ca0d
title: "Worker notices: one per turn, only when the worker has no background work left"
column: Done
order: 16.427860696517413
priority: high
parent: null
branch: worker-notices-one-per-turn-only-when-the-w
pullRequest: 294
createdAt: 2026-11-15T23:35:13.286Z
updatedAt: 2026-11-16T00:34:49.776Z
finishedAt: 2026-11-16T00:34:49.776Z
---

From the 30-session retro (2026-11-16). The manager gets flooded with worker notices and polls on every one:
- "finished its turn": 44 in a dotfiles manager session, 42 in openwrt-config.
- "stopped without sending you a report": 25 in a new-crm manager session, and 12 for a pane the user was talking to directly.
- One new-crm manager read worker session logs by hand 62 times to learn what a worker was doing.

The cause: notices fire while the worker's background /pr-loop, CI wait or /simplify agents are still running.

Want:
- one notice per turn, only when the Stop hook input shows no background tasks or wakeups left;
- the notice carries the worker's last assistant message, or a short tail of it;
- no notice when the pane's last prompt came from the user rather than the manager;
- `pane report <id>` prints a worker's state and last message, so the manager never greps ~/.claude/projects.

<!-- comment 2026-11-15T23:56:09.821Z -->

Note from main-dashboard: build on #258 (auto-close) and #265 (notices held while main is mid-turn); read their code first. The `pane report <id>` verb belongs to this card. Card 787d9a9a (pane dispatch/finish, pr land) runs after this one, so keep the pane command's verb table easy to extend. Do not bump the version.

<!-- comment 2026-11-16T00:10:44.223Z -->

Pull request #294 opened: Worker notices carry the last message, skip turns you typed, and pane report https://github.com/naeemba/dashboard/pull/294

<!-- comment 2026-11-16T00:34:49.775Z -->

Pull request #294 merged: Worker notices carry the last message, skip turns you typed, and pane report https://github.com/naeemba/dashboard/pull/294
