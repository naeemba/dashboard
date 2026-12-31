---
id: b3344e7c-d572-4edb-a9ea-21b732343e66
title: "[Feature] See when a worktree was cut from a guessed remote"
column: Backlog
order: 137
priority: low
milestone: v3
parent: null
createdAt: 2026-12-31T08:59:49.011Z
updatedAt: 2026-12-31T08:59:49.011Z
---

- Who wants it, and why: anyone whose project has several git remotes and no base named with `project set --base`. The app picks a remote for them and says nothing, so a worktree can start from the wrong one. It happened: a worktree started from an old, abandoned remote's main, thousands of commits behind the right branch.
- Done when:
  - Making a worktree in a project with several remotes and no named base answers with a warning. It names the branch used (`<remote>/<branch>`) and the command that sets it: `project set <name> --base <remote>/<branch>`.
  - No warning with one remote, or with a named base.
- Not included: changing which remote is picked.
- Where: the rule is `chosenRemote` in `src/main/app/default-branch.ts`, used by `src/main/app/base-branch.ts`.
- Found in: feedback 7784cfca. Related, done: card 6cace630 (#664), which let `--base` name the remote.
