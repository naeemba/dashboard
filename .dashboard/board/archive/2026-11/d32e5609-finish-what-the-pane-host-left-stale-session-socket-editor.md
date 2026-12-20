---
id: d32e5609-ed23-4ead-acca-0a308334fccf
title: "Finish what the pane host left: stale session socket, editor, orphans"
column: Done
order: 243
priority: medium
parent: null
branch: finish-what-the-pane-host-left-stale-sessio
pullRequest: 303
createdAt: 2026-11-02T00:44:04.385Z
updatedAt: 2026-11-16T11:18:07.551Z
finishedAt: 2026-11-16T11:18:07.551Z
---

The pane host (panes-decision-1) keeps worker shells across a restart. Left for this card: (1) a kept shell's DASHBOARD_SOCKET names the dead run's session socket, so `dashboard pane …` from a kept pane says the app quit; give the session socket a stable path in user data. (2) The editor runs in the app and starts fresh after a restart, because nvim's socket is named after the pid and slot (nvim-remote.ts); name it by pane key and keep it in the host like any pane. (3) Kept shells of a project not reopened run unseen; offer them or kill them once the restore is done. (4) A protocol-version change orphans the old host's shells. (5) Efficiency: every byte is parsed by two headless xterms (host and app), the survivors' screens sit in main until adopted, and data goes one JSON line per pty read. (6) workflow-rule-1 can be relaxed once 1 and the Claude screens' restart cost are settled. See docs/panes/README.md Open questions.

<!-- comment 2026-11-16T10:30:58.539Z -->

From main-dashboard: #301 (manager panes restored) is merged; build on it. Do not bump the version. Run typecheck, lint and test; tests are Windows-safe.

<!-- comment 2026-11-16T10:51:07.349Z -->

Pull request #303 opened: Keep the editor in the pane host, and end kept shells nobody takes back https://github.com/naeemba/dashboard/pull/303

<!-- comment 2026-11-16T11:17:28.755Z -->

Review loop on #303: 2 rounds, floor-addressed. Round 1 fixed 5 findings (55859eb8), round 2 fixed 1 low (45d979f3, test pinning endOlderHost -> stopScope), not re-reviewed. 0 rejected, nothing blocked on a person, no conflict with main. CI 5/5 passed on 45d979f3. Converged, ready to merge.

<!-- comment 2026-11-16T11:18:07.530Z -->

Pull request #303 merged: Keep the editor in the pane host, and end kept shells nobody takes back https://github.com/naeemba/dashboard/pull/303
