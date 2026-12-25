---
id: 5b14fa32-b29c-4fde-9c1d-90d25f75356e
title: "Flaky test: a download in update/install.test.ts drops its connection when the machine is busy"
column: Done
order: 793
priority: medium
milestone: v3
parent: null
branch: flaky-test-a-download-in-update-install-tes
pullRequest: 799
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-25T22:03:09.839Z
updatedAt: 2026-12-25T23:28:42.984Z
finishedAt: 2026-12-25T23:28:26.135Z
---

Since #784. Failed once each in the full runs of #788 and #791 (a dropped connection), and passes alone. Run it under load to reproduce, then find out whether the test's local server or the download itself is at fault: if the download gives up where it should try again, that is a bug people meet on a bad line.

<!-- comment 2026-12-25T22:11:41.002Z -->

A second one of the same kind, take both: src/main/core.test.ts met its 5 s limit in the full runs of #788, #792, #793 and #794 on a busy machine. Alone it took 1.1 to 1.3 s three times and 4.6 s once. Find what it waits on and make that quicker; a longer limit only if nothing else is left. Each of these makes a worker's full check red for no reason.

<!-- comment 2026-12-25T23:02:33.310Z -->

Pull request #799 opened: Keep the bytes an update download got before a drop, and load core outside its test's limit https://github.com/naeemba/dashboard/pull/799

<!-- comment 2026-12-25T23:27:22.531Z -->

Converged, ready to merge. The review loop on #799 ran one round: one comment nit in src/main/update/install.ts, fixed in b44ac1fea and accepted by the final check. Nothing is open, there is no conflict with main, and CI passed on b44ac1fea.

<!-- comment 2026-12-25T23:28:26.054Z -->

Pull request #799 merged: Keep the bytes an update download got before a drop, and load core outside its test's limit https://github.com/naeemba/dashboard/pull/799

<!-- comment 2026-12-25T23:28:42.871Z -->

Pull request #799 merged: Keep the bytes an update download got before a drop, and load core outside its test's limit https://github.com/naeemba/dashboard/pull/799
