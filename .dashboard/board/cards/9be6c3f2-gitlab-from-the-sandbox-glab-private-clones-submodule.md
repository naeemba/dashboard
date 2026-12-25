---
id: 9be6c3f2-248a-4229-b94f-af7bf722ba87
title: "GitLab from the sandbox: glab, private clones, submodule remotes and Git LFS go through the app like gh"
column: Backlog
order: 51
priority: high
milestone: v3
parent: null
createdAt: 2026-12-25T05:13:44.470Z
updatedAt: 2026-12-25T05:13:44.471Z
---

Known gaps of stage 2.5 (#768): in the sandbox glab, cloning a private repository, a submodule's remote and Git LFS all fail, since the sign-in is hidden. The person works with GitLab merge requests in some projects, so this is needed before agents run in the sandbox by default. glab first, with the everyday commands (mr create, view, list, note, update, ci status, api reads), through the same door as gh and with the same refusals. No question to the person.
