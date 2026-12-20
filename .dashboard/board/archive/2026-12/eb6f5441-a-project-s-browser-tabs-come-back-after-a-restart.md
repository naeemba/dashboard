---
id: eb6f5441-c753-4d46-87c4-f6783d9c3baf
title: A project's browser tabs come back after a restart
column: Done
order: 527
priority: medium
parent: null
branch: a-project-s-browser-tabs-come-back-after-a
pullRequest: 623
createdAt: 2026-12-09T10:58:28.406Z
updatedAt: 2026-12-09T13:08:41.961Z
finishedAt: 2026-12-09T13:08:41.961Z
---

Today `docs/browser/README.md:446` says "Tabs do not come back after a restart; the mode does, on the address bar." The person restarts the app (every release) and each project's browser comes back with no tabs; the pages they had open, signed in and scrolled to, have to be found and opened again.

Change: each project's browser remembers its open tabs (url, order, which one was active) and reopens them when the app starts, in the same project. Sign-ins already survive (the persist:browser-<hash> partition, browser decisions), so a reopened tab comes back signed in.

Questions the worker settles and records as a browser decision:
- Which tabs: the person's own and the ones an agent opened, or only the person's. An agent's claimed tab reopened with no agent on it may be clutter.
- When: at launch for every project, or lazily when the project's browser is first shown (cheaper with many projects).
- Where it is stored: beside the project's other per-project state, written on tab open, close, navigate and switch, not only on quit (a crash or kill must not lose it).

Update docs/browser/README.md:446 and the README.md line a person reads. A decision module with a test for what is saved and restored (workflow-rule-2).

<!-- comment 2026-12-09T12:45:41.717Z -->

Pull request #623 opened: Browser: a project's own tabs come back after a restart https://github.com/naeemba/dashboard/pull/623

<!-- comment 2026-12-09T13:07:58.675Z -->

Review loop converged, ready to merge: 2 rounds, 4 findings fixed (c4f88cf3: a data: tab no longer wipes the saved list, no restore/save while joined to a host, restore guard tied to its run; 233fd9cb: test pins the joined check in save). Nothing open, CI green on 233fd9cb.

<!-- comment 2026-12-09T13:08:41.922Z -->

Pull request #623 merged: Browser: a project's own tabs come back after a restart https://github.com/naeemba/dashboard/pull/623
