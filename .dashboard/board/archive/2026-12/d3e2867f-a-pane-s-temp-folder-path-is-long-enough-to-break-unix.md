---
id: d3e2867f-7817-42be-a70a-20143e77b6a4
title: A pane's temp folder path is long enough to break unix sockets made under it
column: Done
order: 16.72636815920398
priority: high
parent: null
branch: a-pane-s-temp-folder-path-is-long-enough-to
pullRequest: 510
createdAt: 2026-12-01T09:18:39.301Z
updatedAt: 2026-12-01T09:50:06.749Z
finishedAt: 2026-12-01T09:50:06.749Z
---

Found by the 378dbf11 worker (#509), 2026-12-01: in a pane, 5 socket test files time out (host-socket, pane-host, pane-host-older, screen-host, session-socket) because the per-pane TMPDIR from #504 (~/.cache/dashboard/tmp/<8 hex>/<10 hex>-1, 54 chars) pushes socket paths past the 108-byte sun_path limit; with TMPDIR=/tmp they pass. Same hits any tool a worker runs that makes a socket under TMPDIR (Claude Code's own task dirs sit under it too: .../claude-1000/<project dir>/<session>/tasks). Fix at the root, where #504 builds the TMPDIR: a short on-disk path, and a test that the longest socket path the app's own tests build under it stays under 108 bytes. Keep it on disk, not tmpfs (#504's reason).

<!-- comment 2026-12-01T09:24:18.147Z -->

Fixed in the test guard, not in #504's TMPDIR. The failing path was TMPDIR(54) + the guard's vitest-XXXXXX(14) + session-socket's socket-test-XXXXXX/dashboard-XXXXXX/session.sock(49) = 117 > 107. Shortening the pane folder can save ~10 bytes at most (home and cache home are the user's), and a job folder j1234 under /home/sharp would still land at ~108; any longer home breaks it. The guard already rooted the run at /tmp on a mac for the same reason; it now roots at /var/tmp off Windows (on disk, ext4 here, fixed length), so the suite's sockets are ~71 bytes whatever TMPDIR is. No socket sits under a pane TMPDIR today (find -type s found none); Claude Code's task dirs there are 214 bytes long already, so no TMPDIR shortening would let a socket fit there.

<!-- comment 2026-12-01T09:25:55.144Z -->

Pull request #510 opened: Run the test suite's temporary folder in /var/tmp, so its sockets fit in a pane https://github.com/naeemba/dashboard/pull/510

<!-- comment 2026-12-01T09:45:39.823Z -->

Review loop: converged, ready to merge. 2 rounds, ended floor-addressed. Round 1 (57f3505d): the run's temporary folder under /var/tmp is now also removed on exit, so an interrupted run leaves nothing behind. Round 2 (5c637061): a test for that exit listener. The final check accepted it, nothing was rejected and nothing is open. CI passed on the head commit 5c637061. The fix's design is unchanged: the guard roots the run at /var/tmp, and the pane TMPDIR is untouched.

<!-- comment 2026-12-01T09:50:06.721Z -->

Pull request #510 merged: Run the test suite's temporary folder in /var/tmp, so its sockets fit in a pane https://github.com/naeemba/dashboard/pull/510
