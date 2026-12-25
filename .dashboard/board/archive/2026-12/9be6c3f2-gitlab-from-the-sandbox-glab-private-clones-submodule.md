---
id: 9be6c3f2-248a-4229-b94f-af7bf722ba87
title: "GitLab from the sandbox: glab, private clones, submodule remotes and Git LFS go through the app like gh"
column: Done
order: 772
priority: high
milestone: v3
parent: null
branch: gitlab-from-the-sandbox-glab-private-clones
pullRequest: 772
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-25T05:13:44.470Z
updatedAt: 2026-12-25T11:00:07.451Z
finishedAt: 2026-12-25T11:00:07.451Z
---

Known gaps of stage 2.5 (#768): in the sandbox glab, cloning a private repository, a submodule's remote and Git LFS all fail, since the sign-in is hidden. The person works with GitLab merge requests in some projects, so this is needed before agents run in the sandbox by default. glab first, with the everyday commands (mr create, view, list, note, update, ci status, api reads), through the same door as gh and with the same refusals. No question to the person.

Read first: docs/sandbox/README.md (the door, Known gaps) and the gh code in src/main/door/, which this shares rather than copies. glab is the first pull request. Private clones, submodule remotes and Git LFS follow in it only if they stay small; otherwise say what each would take. The switch workerMerging holds for glab mr merge too.

Working rules: main is v3 now; do not touch the 2.x branch. Pick where there is a sensible answer and list the picks in the pull request; stop only if the card turns out wrong. Docs in the same pull request. Test only in throwaway repositories with local bare remotes and a separate copy of the app with its own folders; never push to or call a real remote, and never copy a sign-in. One vitest run at a time, subagents run no tests. The disk has about 3 GB free: clean up. The week's usage may run out during the work: commit and push often, so it can go on later.

<!-- comment 2026-12-25T10:00:07.050Z -->

Pull request #772 opened: Agents in the sandbox use GitLab's glab through the app, as they use gh https://github.com/naeemba/dashboard/pull/772

<!-- comment 2026-12-25T10:00:59.413Z -->

For the review of #772: run the whole pnpm check once on the final code (the last full run had one failure, fixed since), and the real sandbox tests for gh and glab here, as CI skips them.

<!-- comment 2026-12-25T10:58:24.133Z -->

Review of #772: converged, ready to merge. 5 rounds, 18 findings addressed, 1 rejected (sign-ins in GH_CONFIG_DIR / GLAB_CONFIG_DIR, older than this change). CI passed on the head commit. After the loop, main was merged in (conflict in sandbox-rules.ts, both sides kept) and glab was named in the agents' instructions and sandbox guide; no review round read those two commits. Open for a decision: forge-outside.ts:67 takes the push remote's path to be on the base's host even when origin is on another forge, so with origin on codeberg.org/me and upstream on gitlab.com, a glab change with no number could reach a stranger's merge request from gitlab.com/me with the same branch name. remote.pushDefault set to the GitLab remote avoids it.

<!-- comment 2026-12-25T11:00:07.309Z -->

Pull request #772 merged: Agents in the sandbox use GitLab's glab through the app, as they use gh https://github.com/naeemba/dashboard/pull/772
