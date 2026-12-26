---
id: 162129f2-4f33-47a3-a02a-8ec44d2d5478
title: "Sandbox: clone private repositories, and fetch and push a submodule's remote"
column: Done
order: 786
priority: high
milestone: v3
parent: null
branch: sandbox-clone-private-repositories-and-fetc
pullRequest: 789
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-25T10:00:40.987Z
updatedAt: 2026-12-25T21:47:23.481Z
finishedAt: 2026-12-25T21:47:19.084Z
---

Left out of 9be6c3f2 (#772); see Known gaps in docs/sandbox/README.md. Needed before agents run in the sandbox by default. For GitHub and GitLab alike.

- Private clones: the door knows only the addresses in the project's closed config. It needs a second rule (reading any repository on a host the project has a remote on), the helper given to git clone, and the same for later fetches in the new clone.
- Submodule remotes: the same rule, and a way in for the git that git submodule starts, which is not the one on the PATH.

No question to the person. Tests with local stand-ins only.

<!-- comment 2026-12-25T20:56:16.844Z -->

Pull request #789 opened: sandbox: clone private repositories, and fetch and push submodules https://github.com/naeemba/dashboard/pull/789

<!-- comment 2026-12-25T20:56:29.290Z -->

Pull request #789 opened: sandbox: clone private repositories, and fetch and push submodules https://github.com/naeemba/dashboard/pull/789

<!-- comment 2026-12-25T21:46:01.005Z -->

Review loop on #789 converged, ready to merge: 2 rounds, 7 findings fixed, 1 rejected (CodeQL on run-outside.ts:19). The branch then conflicted with main on GitHub, so main was merged in cleanly as 09a1ba5bd. CI passed on that commit. An earlier Windows run failed on a 5 s timeout in install-skills.test.ts, a file this pull request does not touch; it passed on the new run.

<!-- comment 2026-12-25T21:47:19.003Z -->

Pull request #789 merged: sandbox: clone private repositories, and fetch and push submodules https://github.com/naeemba/dashboard/pull/789

<!-- comment 2026-12-25T21:47:23.328Z -->

Pull request #789 merged: sandbox: clone private repositories, and fetch and push submodules https://github.com/naeemba/dashboard/pull/789
