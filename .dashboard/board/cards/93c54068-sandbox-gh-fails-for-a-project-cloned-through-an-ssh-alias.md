---
id: 93c54068-26e6-43ed-b570-ac2a52739eed
title: "Sandbox: gh fails for a project cloned through an ssh alias with a dot (git@github.com-work:owner/name)"
column: Backlog
order: 91
priority: medium
parent: null
createdAt: 2026-12-26T00:41:06.908Z
updatedAt: 2026-12-26T00:41:06.908Z
---

**`gh` in the sandbox does not work for a project cloned through an ssh alias with a dot in it** (`src/main/door/forge-outside.ts`, `onForge`)

`onForge` asks the person's ssh settings for the host only when the name has no dot. A remote at `git@github.com-work:owner/project.git`, with `HostName github.com` for it, keeps the host `github.com-work`. An agent's `gh pr list` then runs with `GH_HOST=github.com-work` and `--repo=github.com-work/owner/project`, and `gh` answers `error connecting to github.com-work`. With the alias `work` the same command goes to `github.com`. `glab` goes the same way for an alias of a GitLab.

Fix: ask ssh for a dotted name too, but keep the written one where ssh gives an address that is no forge's name, such as `HostName 10.0.0.5` for `git.work.test`.

Review comment: https://github.com/naeemba/dashboard/pull/806#discussion_r5057946456

Issue: https://github.com/naeemba/dashboard/issues/810
Review: https://github.com/naeemba/dashboard/pull/806#discussion_r5057946456
