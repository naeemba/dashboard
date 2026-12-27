---
id: 91ec3dd8-4617-4158-9b88-3d992e4c1a9c
title: Check two claims about the look for agent settings changed in a subfolder
column: Backlog
order: 101
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-27T00:42:00.486Z
updatedAt: 2026-12-27T00:42:00.487Z
---

From an automated security check during #820, on src/main/sandbox/settings-below.ts, which came with #817. Neither is verified.
1. Some folder links could hide a changed agent settings file, so the person is not told.
2. A very large tree could defeat the size limit of the look.
Prove or refute each with a test first; fix only what is proven. sandbox-decision-13 has the design.
