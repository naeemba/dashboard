---
id: 25b7865f-c101-4cc2-a6e9-0c82a018b74f
title: "Sandbox: Git LFS goes through the app"
column: Doing
order: 1
priority: medium
milestone: v3
parent: null
branch: sandbox-git-lfs-goes-through-the-app
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-25T10:00:50.574Z
updatedAt: 2026-12-25T23:46:56.195Z
---

Left out of 9be6c3f2 (#772); see Known gaps in docs/sandbox/README.md. Git LFS speaks HTTP of its own, so the door needs a request of its own for it, with the app running git lfs push and fetch outside. Tests with local stand-ins only.
