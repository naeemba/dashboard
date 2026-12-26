---
id: 794a5205-9c45-47f4-a4d5-e87f5bbff166
title: gh in the sandbox fails for a project cloned through an ssh alias with a dot
column: Cancelled
order: 48
priority: medium
parent: null
createdAt: 2026-12-26T00:46:27.600Z
updatedAt: 2026-12-26T00:47:06.739Z
finishedAt: 2026-12-26T00:47:06.739Z
---

onForge in src/main/door/forge-outside.ts asks the person's ssh settings for the host only when the name has no dot. A remote at git@github.com-work:owner/project.git, with HostName github.com, keeps the host github.com-work.

What happens: an agent's gh pr list runs with GH_HOST=github.com-work and answers 'error connecting to github.com-work'. glab goes the same way for an alias of a GitLab.

Fix: ask ssh for a dotted name too, but keep the written one where ssh gives no forge's name, such as HostName 10.0.0.5.

Issue: https://github.com/naeemba/dashboard/issues/810
Review: https://github.com/naeemba/dashboard/pull/806#discussion_r5057946456
