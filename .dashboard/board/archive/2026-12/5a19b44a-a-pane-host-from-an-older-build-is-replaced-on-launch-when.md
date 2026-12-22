---
id: 5a19b44a-685b-4171-9ec7-bf95f970b282
title: A pane host from an older build is replaced on launch when it holds no shells
column: Done
order: 16.895522388059703
priority: high
parent: null
branch: a-pane-host-from-an-older-build-is-replaced
pullRequest: 634
createdAt: 2026-12-15T09:24:16.397Z
updatedAt: 2026-12-15T19:22:14.579Z
finishedAt: 2026-12-15T19:22:14.579Z
---

What happened (2026-12-15): the app was rebuilt to 2.74.0+5dd39fea (with #629's node-pty fix) and restarted, but the pane host from the previous 2.72 build (pid started 2026-12-14 18:46) kept running. Same protocol version, so the new app adopted it; the host ran the old code in memory and every new terminal in every project ended at once with exit code 127. Stopping the host by hand fixed it. Any fix to pane-host code or node-pty is invisible until the old host is stopped.

Ask: the host says which build it is (the app's build stamp, e.g. in its hello answer; keep panes-decision-1's protocol rules and the older-host handling around olderHostSockets in mind). On launch, when the host's build differs from the app's:
- the host holds no shells: replace it quietly (quit it and start a fresh one from this build), so the user never has to;
- it holds shells: keep it so nothing is lost, and say on the status bar that terminals run on an older build, with a way (a key/row, keyboard first) to replace it now.
A host too old to report a build counts as a different build. The decision goes in a small module with a test (workflow-rule-2). Record it as a panes decision (ask docs next-id) and update docs/panes. The user-facing words should be plain: 'terminals run on an older version'.

<!-- comment 2026-12-15T09:38:01.156Z -->

Pull request #1 closed without merging: Replace a pane host of an older build: quietly when empty, on asking when it holds shells https://github.com/beny1993/dashboard/pull/1

<!-- comment 2026-12-15T09:47:25.301Z -->

Pull request #634 opened: Replace a pane host of an older build: quietly when empty, on asking when it holds shells https://github.com/naeemba/dashboard/pull/634

<!-- comment 2026-12-15T11:29:06.708Z -->

Review of fork PR #634 posted (comment review): 3 medium, 10 low, 4 nit, all in scope. Fix before merge: update:terminals missing from CLIENT_CHANNELS; spawns during the replace wait run in-process; keep-older still sends new terminals to the old host, 127 incident repeats. https://github.com/naeemba/dashboard/pull/634#pullrequestreview-6350013668

<!-- comment 2026-12-15T11:29:29.528Z -->

No review worktree: /pr-loop is not installed (no /Users/benyaminchehrazi/.claude/commands/pr-loop.md); install it with `git clone https://github.com/naeemba/claude-pr-loop && cd claude-pr-loop && ./install.sh`, then start the review again

<!-- comment 2026-12-15T19:21:28.651Z -->

Pull request #634 merged: Replace a pane host of an older build: quietly when empty, on asking when it holds shells https://github.com/naeemba/dashboard/pull/634

<!-- comment 2026-12-15T19:22:14.539Z -->

Pull request #634 merged: Replace a pane host of an older build: quietly when empty, on asking when it holds shells https://github.com/naeemba/dashboard/pull/634
