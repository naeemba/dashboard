---
id: 8b028c7a-e1c4-4aa4-84d6-8ed41254bf49
title: Worker panes deny permission prompts instead of waiting on them
column: Done
order: 338
priority: medium
parent: null
branch: worker-panes-deny-permission-prompts-instea
pullRequest: 412
createdAt: 2026-11-27T11:02:28.904Z
updatedAt: 2026-11-27T12:15:35.045Z
finishedAt: 2026-11-27T12:15:35.045Z
---

From the Claude releases research (docs/research once #? lands; /tmp/research-keep/claude-news.md). Claude Code 2.1.319 added permissions.denyInsteadOfPrompting: a call that would wait on a permission prompt is denied and the turn goes on. Today a worker that hits a prompt sits blocked and holds a pane-pool slot (workers-decision-11) until someone notices. Do: confirm the setting's exact name and behaviour in the Claude Code docs/changelog first; then set it for worker sessions only (the settings or flags the app passes when it starts a worker; main and user-typed sessions keep prompting), so a denied call shows up in the worker's report instead of a silent stall. Decision module and test for which sessions get it; workers docs updated.

<!-- comment 2026-11-27T11:04:44.549Z -->

Report: docs/research/claude-releases-2026-09-27-to-11-27.md (PR #409).

<!-- comment 2026-11-27T11:05:27.335Z -->

Report path: docs/research/claude-releases-2026-09-27-to-11-27.md (#409), in place of the /tmp one named in the notes.

<!-- comment 2026-11-27T11:44:05.874Z -->

Pull request #412 opened: Workers deny a permission prompt instead of waiting on it https://github.com/naeemba/dashboard/pull/412

<!-- comment 2026-11-27T11:44:51.011Z -->

User decision: accept that denyInsteadOfPrompting also denies a worker's questions to the user. A worker carries on and reports its open questions to main, which brings them to the user. Reason: a worker stopped on a question holds a pool slot until someone looks at its pane.

<!-- comment 2026-11-27T12:14:41.064Z -->

Review loop: 2 rounds, floor-addressed. R1 bumped the Agent SDK to 0.3.332 (0.3.316 bundled Claude Code 2.1.316, which ignores denyInsteadOfPrompting on screen workers) with a pin test; R2 updated docs naming the old pin. Per the user's decision, workers-decision-12 and the workers README now say questions are denied too, and a worker reports them to main (e52e8d7a). CI green on e52e8d7a. Converged, ready to merge.

<!-- comment 2026-11-27T12:15:35.024Z -->

Pull request #412 merged: Workers deny a permission prompt instead of waiting on it https://github.com/naeemba/dashboard/pull/412
