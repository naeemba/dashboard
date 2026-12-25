---
id: 5b14fa32-b29c-4fde-9c1d-90d25f75356e
title: "Flaky test: a download in update/install.test.ts drops its connection when the machine is busy"
column: Backlog
order: 74
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-25T22:03:09.839Z
updatedAt: 2026-12-25T22:03:09.839Z
---

Since #784. Failed once each in the full runs of #788 and #791 (a dropped connection), and passes alone. Run it under load to reproduce, then find out whether the test's local server or the download itself is at fault: if the download gives up where it should try again, that is a bug people meet on a bad line.
