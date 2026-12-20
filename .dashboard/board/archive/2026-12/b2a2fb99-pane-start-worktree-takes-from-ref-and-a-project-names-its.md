---
id: b2a2fb99-de06-4fc9-b1e5-810bcf237ab9
title: pane start --worktree takes --from <ref>, and a project names its worktree setup step
column: Done
order: 516
priority: medium
parent: null
branch: pane-start-worktree-takes-from-ref-and-a-pr
pullRequest: 612
createdAt: 2026-12-07T13:42:58.361Z
updatedAt: 2026-12-08T16:18:50.081Z
finishedAt: 2026-12-08T16:18:50.081Z
---

pragma (GitLab, no cards): for each dispatch main ran `git worktree add … ../insta-experiences-mr241 gitlab/<branch> && ln -s ../insta-experiences/node_modules …`, then `pane start --in`, and later unlinked and removed it by hand: 5 worktrees, 2 removals. `pane start --worktree` cannot name a base ref or a merge request's head. The node_modules symlink makes the repo's husky hook fail (`ERR_PNPM_UNSAFE_MODULES_DIR`), so 13 of 16 briefs told workers to commit with --no-verify and 3 hook failures happened anyway.

Wanted: `pane start --worktree --from <ref>` (a branch to work on, or a commit to stand detached at), the app owning its removal as for any throwaway worktree; a per-project worktree setup step (install, or how to share modules in a way the repo's hooks accept) run for every worktree the app makes. Usage text and docs.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-08T15:48:49.984Z -->

Pull request #612 opened: pane start --worktree takes --from <ref>; projects.yaml names a worktreeSetup https://github.com/naeemba/dashboard/pull/612

<!-- comment 2026-12-08T16:18:00.590Z -->

Review loop converged, ready to merge. 2 rounds: r1 fixed a --from local branch not fast-forwarded to its upstream (high) plus 4 nits (shared posixShell, one capped fetchOnce, setup tests, file comment) in aacdb9bc; r2 aligned the throwaway fast-forward's refusal reading with the other callers and docs (low) in 145ba2fa. Nothing rejected or open, no conflicts, CI green on the head commit.

<!-- comment 2026-12-08T16:18:50.028Z -->

Pull request #612 merged: pane start --worktree takes --from <ref>; projects.yaml names a worktreeSetup https://github.com/naeemba/dashboard/pull/612
