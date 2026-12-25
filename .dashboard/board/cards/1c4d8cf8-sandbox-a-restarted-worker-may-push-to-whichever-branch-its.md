---
id: 1c4d8cf8-47a5-41ab-be05-f92f0e87baa3
title: "Sandbox: a restarted worker may push to whichever branch its worktree is on then"
column: Backlog
order: 84
priority: low
milestone: v3
parent: null
createdAt: 2026-12-25T23:11:44.406Z
updatedAt: 2026-12-25T23:11:44.407Z
---

Left open by #801, in the sandbox README's known gaps. The branch a worker may push to is read again at each start. A worker that switches its worktree to another branch and is then restarted may push there. One restarted in the middle of a rebase is on no branch and cannot push until it is started again.

Done when: the branch of the first start is kept in the app's own record and used at every later start, in both cases.
