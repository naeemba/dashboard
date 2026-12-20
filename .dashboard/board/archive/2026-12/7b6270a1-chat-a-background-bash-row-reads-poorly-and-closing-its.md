---
id: 7b6270a1-3198-4767-b331-ad5cde9c5b8c
title: "Chat: a background Bash row reads poorly, and closing its popup opens a second one"
column: Done
order: 539
priority: medium
parent: null
branch: chat-a-background-bash-row-reads-poorly-and
pullRequest: 636
createdAt: 2026-12-15T10:04:38.217Z
updatedAt: 2026-12-15T10:46:29.131Z
finishedAt: 2026-12-15T10:46:29.131Z
---

Seen in main's Claude screen, 2026-12-15: a Bash call run with run_in_background shows as a row with the raw command line (`cd /home/sharp/...; node "$DASHBOARD_COMMAND" pr land 635 > /tmp/land-635.log 2>&1; tail -3 /tmp/land-635.log`) and the tag "local bash".

1. Handle it better: lead with the call's `description` rather than the raw command, which stays one keypress or click away. Show whether the background command is still running or has finished, with its exit code, and when it finished, its last output lines (the task notification carries them).
2. Bug: clicking the row opens a popup. Clicking outside it to close it opens another popup. One click outside should close the popup and open nothing. Find what the outside click lands on, or what re-opens it; a test for the decision if it is a branch.

Keyboard first (conventions-rule-1): the row and its popup stay reachable and closable without the mouse.

<!-- comment 2026-12-15T10:17:26.665Z -->

Pull request #636 opened: Chat: name a background command by its call, and close its sheet on a click beside https://github.com/naeemba/dashboard/pull/636

<!-- comment 2026-12-15T10:32:05.766Z -->

Review loop converged, ready to merge: 2 rounds, 6 findings fixed (b85aec11, a9054946), none rejected or open, CI green on a9054946.

<!-- comment 2026-12-15T10:46:29.090Z -->

Pull request #636 merged: Chat: name a background command by its call, and close its sheet on a click beside https://github.com/naeemba/dashboard/pull/636
