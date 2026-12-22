---
id: 60ea7910-3083-43e9-934c-a4818c9d6fe0
title: Stop a pane's systemd scope when the pane closes or is released
column: Done
order: 16.28358208955224
priority: high
parent: null
branch: work-board-card-60ea7910-3083-43e9-934c-a48
pullRequest: 255
createdAt: 2026-11-09T11:16:06.240Z
updatedAt: 2026-11-09T20:55:11.195Z
finishedAt: 2026-11-09T20:55:11.195Z
---

Part 3 of 4 (after part 1 merges): stop a pane's scope when the pane closes or is released.

pane.close and pane.release (src/main/actions/pane/) stop the pane's recorded scope with `systemctl --user stop <unit>` after the shell ends, so a dev server or watcher the agent detached goes too (today it outlives the pane). A scope that is already gone is fine. Through the pane actions only (actions-rule-1). A scope survives an app restart like the pane host's shells; pane.restore re-reads its unit name. No scope recorded (fallback, Windows, macOS): nothing to stop.
Tests: the decision (which unit to stop, when, none recorded) pure with tests; the systemctl call behind a port. Hand check: start `sleep 1000 &` disowned in an agent pane, release the pane, the sleep is gone. Docs: docs/processes, panes README, history.
Engineering bar: clean, testable, readable.

<!-- comment 2026-11-09T12:17:22.228Z -->

Shipped in #255: pane.close stops the pane's recorded scope (systemctl --user stop --no-block) after dropping its shell; pane.release goes through it and reports a failed stop. Not done: project close drops panes without pane.close, so their scopes stay; a dispatch that replaces a pane's shell leaves the old scope.

<!-- comment 2026-11-09T20:55:11.195Z -->

Pull request #255 merged: Stop a pane's systemd scope when the pane closes or is released https://github.com/naeemba/dashboard/pull/255
