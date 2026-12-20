---
id: b9622436-834a-46e3-9b10-ad02f1ffb459
title: Release keeps the README current with what the release changes
column: Done
order: 461
priority: medium
parent: null
branch: release-keeps-the-readme-current-with-what
pullRequest: 546
createdAt: 2026-12-04T13:23:11.823Z
updatedAt: 2026-12-04T14:28:19.360Z
finishedAt: 2026-12-04T14:28:19.360Z
---

User ask 2026-12-04: the release process checks the README against the latest changes and updates it when needed. The README (238 lines, 10 sections) was last touched 7 days ago, before 2.64–2.67 added e.g. the Queues and Feedback tabs, job run --wait, theme contrast, feedback/docs next-id commands.
Design: scripts/release.sh, before it tags, lists the pull requests merged since the last tag (titles and changed files) and decides whether any is user-facing: a key or action (src/shared/keys/actions.ts), a setting (src/shared/settings/), a screen or manager tab, a CLI verb or MCP tool, install or platform support. If some are and README.md did not change in that range, it stops with that list and a one-line ask: update the README (in a pull request), or run again with --readme-ok to say it needs nothing. The decision (which changes count as user-facing; whether the README was touched since the tag) goes in a module beside release-checks with tests over real ranges (v2.66.0..v2.67.0 must flag). Writing the README text stays with whoever runs the release (main writes it as a normal PR); the script only checks. Also: a one-time README pass now, covering everything since it was last updated, in the same PR. Docs in the release feature's docs.

<!-- comment 2026-12-04T14:11:17.839Z -->

Pull request #546 opened: Release stops when the README did not follow user-facing changes; README caught up to 2.67 https://github.com/naeemba/dashboard/pull/546

<!-- comment 2026-12-04T14:27:12.580Z -->

Review loop converged in 2 rounds, ready to merge. Fixed: the v2.66.0..v2.67.0 log fixture the tests read was git-ignored, now tracked (42df233e); README claimed MCP tools for the pr verbs, corrected (2ed5953f). Nothing rejected or open. CI green on the head commit.

<!-- comment 2026-12-04T14:28:19.284Z -->

Pull request #546 merged: Release stops when the README did not follow user-facing changes; README caught up to 2.67 https://github.com/naeemba/dashboard/pull/546
