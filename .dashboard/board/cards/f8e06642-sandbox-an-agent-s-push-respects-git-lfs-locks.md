---
id: f8e06642-72bb-4273-a767-9ab9dc94b628
title: "Sandbox: an agent's push respects Git LFS locks"
column: Backlog
order: 89
priority: low
milestone: v3
parent: null
createdAt: 2026-12-26T00:06:48.504Z
updatedAt: 2026-12-26T00:06:48.505Z
---

Left open by #806. Git LFS outside the sandbox refuses a push that changes a file someone else has locked. An agent's push from the sandbox does not check: with design.psd locked by a colleague, the agent's change to it goes through.

Done when: a push from the sandbox that changes a file locked by someone else is refused, naming the file and who holds the lock, and a server without locks works as before.
