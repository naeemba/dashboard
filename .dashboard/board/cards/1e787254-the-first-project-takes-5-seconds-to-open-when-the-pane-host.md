---
id: 1e787254-7032-47cc-a6d5-454afc01c13f
title: The first project takes 5 seconds to open when the pane host cannot start (no $SHELL, or Windows without node)
column: Review
order: 12
priority: medium
milestone: v3
parent: null
branch: the-first-project-takes-5-seconds-to-open-w
pullRequest: 797
assignee: Naeem Baghi
agent: terminal 11
createdAt: 2026-12-25T00:32:28.350Z
updatedAt: 2026-12-25T22:22:35.295Z
---

Found in stage 1.3 (#762), older than that card. With no $SHELL set, or on Windows with no node on the path, opening the first project waits 5 seconds for a pane host that never started. Say at once that it could not start, and why, in place of waiting out the time limit.

<!-- comment 2026-12-25T22:22:34.804Z -->

Pull request #797 opened: Stop waiting for a pane host that could not start, and say why https://github.com/naeemba/dashboard/pull/797
