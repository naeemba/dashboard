---
id: d8262d4c-a447-495e-b6db-108321eaf8d8
title: docs next-id verb for the next free decision or rule id
column: Done
order: 688
priority: low
parent: null
branch: docs-next-id-verb-for-the-next-free-decisio
pullRequest: 541
createdAt: 2026-12-02T11:23:09.467Z
updatedAt: 2026-12-04T12:48:17.808Z
finishedAt: 2026-12-04T12:48:17.808Z
---

From research card 5ba68c32 (sweep of 51 sessions after 2.66.0, 2026-12-02). #10: 8 calls in 4 sessions run the for n in $(gh pr list…); do gh pr diff $n; done | grep loop to number a docs id, one exiting 128 on FETCH_HEAD. Want: dashboard docs next-id <feature> <decision|rule>, over origin/main and open pull requests (GitHub and GitLab); the work-card skill names it. New file under src/main/command/.

<!-- comment 2026-12-04T12:35:17.811Z -->

Pull request #541 opened: Add docs next-id: the next docs id free on the base branch and in open pull requests https://github.com/naeemba/dashboard/pull/541

<!-- comment 2026-12-04T12:47:31.761Z -->

Review loop converged in 1 round, ready to merge. Fixed 4 low/nit findings: next-id leaves out the asking branch's own PR (51473f62), the fetch and diffs now have a timeout (ad137a94), a test covers diff batching past 8 (667315c2), the MCP tool row moved to its own group (c03f7b31). Nothing open; CI green on the head commit.

<!-- comment 2026-12-04T12:48:17.770Z -->

Pull request #541 merged: Add docs next-id: the next docs id free on the base branch and in open pull requests https://github.com/naeemba/dashboard/pull/541
