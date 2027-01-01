---
id: dc87a4b6-2939-4700-a4f2-3ba485144e9e
title: The app ignores a quit signal while its stopped-launch box is open
column: Cancelled
order: 60
priority: low
milestone: v3
parent: null
createdAt: 2026-12-27T01:04:33.734Z
updatedAt: 2027-01-01T17:06:05.288Z
finishedAt: 2027-01-01T17:06:05.288Z
---

Seen on Linux at ff209bde6 (#825), with a settings.json that does not read: the box is open, SIGTERM is sent, and the app is still there 5 seconds later. Ok and Enter close it at once. showErrorBox holds the main process, so its own handler never runs. Who meets it: a logout or shutdown with the box open waits until the system kills the app. errors-decision-7.

<!-- comment 2027-01-01T17:05:57.967Z -->

Cancelled on the person's word, 2027-01-01, after judging every open bug against main. True in the code, but it needs a broken settings.json and a logout with the box still open, and nothing is lost.
