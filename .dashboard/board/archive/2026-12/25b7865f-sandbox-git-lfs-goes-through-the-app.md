---
id: 25b7865f-c101-4cc2-a6e9-0c82a018b74f
title: "Sandbox: Git LFS goes through the app"
column: Done
order: 801
priority: medium
milestone: v3
parent: null
branch: sandbox-git-lfs-goes-through-the-app
pullRequest: 806
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-25T10:00:50.574Z
updatedAt: 2026-12-26T01:11:45.519Z
finishedAt: 2026-12-26T01:11:27.669Z
---

Left out of 9be6c3f2 (#772); see Known gaps in docs/sandbox/README.md. Git LFS speaks HTTP of its own, so the door needs a request of its own for it, with the app running git lfs push and fetch outside. Tests with local stand-ins only.

<!-- comment 2026-12-26T00:06:37.083Z -->

Pull request #806 opened: Carry Git LFS files through the app for an agent in the sandbox https://github.com/naeemba/dashboard/pull/806

<!-- comment 2026-12-26T00:07:21.507Z -->

Pull request #806 opened: Carry Git LFS files through the app for an agent in the sandbox https://github.com/naeemba/dashboard/pull/806

<!-- comment 2026-12-26T01:10:07.802Z -->

Review loop converged on #806 (floor-addressed), ready to merge: 4 rounds, 15 findings addressed, 0 rejected, CI green on 60ab93396. For the person merging: 60ab93396 skips one Git LFS test suite on Windows (it needs /bin/sh). The final check rejected it only because no review thread asked for it; it found no defect, and Windows CI fails without it.

<!-- comment 2026-12-26T01:11:27.594Z -->

Pull request #806 merged: Carry Git LFS files through the app for an agent in the sandbox https://github.com/naeemba/dashboard/pull/806

<!-- comment 2026-12-26T01:11:45.422Z -->

Pull request #806 merged: Carry Git LFS files through the app for an agent in the sandbox https://github.com/naeemba/dashboard/pull/806
