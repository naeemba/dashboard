---
id: 03811285-c65e-4bc6-beb7-cc8c0b32a25e
title: "Sandbox: hide cloud and GPG keys kept where a variable says (KUBECONFIG, AWS_SHARED_CREDENTIALS_FILE, GNUPGHOME and others)"
column: Done
order: 794
priority: medium
milestone: v3
parent: null
branch: sandbox-hide-cloud-and-gpg-keys-kept-where
pullRequest: 802
assignee: Naeem Baghi
agent: terminal 9
createdAt: 2026-12-25T22:08:15.071Z
updatedAt: 2026-12-25T23:44:26.384Z
finishedAt: 2026-12-25T23:44:26.384Z
---

Found while fixing 09efd1b0 (GH_CONFIG_DIR, GLAB_CONFIG_DIR), which covers only gh and glab.

`otherKeys` in `src/main/sandbox/sandbox-rules.ts` hides `~/.aws`, `~/.azure`, `~/.kube`, `~/.docker/config.json`, `~/.gnupg`, `~/.password-store` and `gcloud` in their usual places only.

What happens: a person with `KUBECONFIG=~/clusters/work.yaml` starts an agent, which runs `cat "$KUBECONFIG"` and reads the cluster key, though `readableKeys` is closed.

Variables to follow: `AWS_SHARED_CREDENTIALS_FILE`, `AWS_CONFIG_FILE`, `AZURE_CONFIG_DIR`, `KUBECONFIG` (a list of files, split at `path.delimiter`), `DOCKER_CONFIG` (a folder), `GNUPGHOME`, `PASSWORD_STORE_DIR`, `CLOUDSDK_CONFIG`.

<!-- comment 2026-12-25T22:53:34.178Z -->

CLOUDSDK_CONFIG belongs here too (left open by #794): with CLOUDSDK_CONFIG=~/.gcloud-work an agent can read the Google Cloud sign-in there. #794 hides gcloud below XDG_CONFIG_HOME and ~/.config.

<!-- comment 2026-12-25T23:13:40.280Z -->

Pull request #802 opened: sandbox: hide cloud, cluster and GPG keys kept where a variable says https://github.com/naeemba/dashboard/pull/802

<!-- comment 2026-12-25T23:14:21.387Z -->

Pull request #802 opened: sandbox: hide cloud, cluster and GPG keys kept where a variable says https://github.com/naeemba/dashboard/pull/802

<!-- comment 2026-12-25T23:27:29.160Z -->

No review worktree: 1:7 is idle (done) and holds /home/sharp/Workspace/personal/dashboard.worktrees/sandbox-hide-cloud-and-gpg-keys-kept-where: pane send 1:7 to continue it, or pane release 1:7

<!-- comment 2026-12-25T23:43:20.190Z -->

Converged, ready to merge: 2 rounds, CI passed on 4ba11a58f. Also hides the file GOOGLE_APPLICATION_CREDENTIALS names (card f760980f). Still open, documented under Known gaps and not fixed: a variable set only in the shell's start file is not seen, so with KUBECONFIG exported in ~/.zshrc and the app started from a launcher, zsh -ic 'cat "$KUBECONFIG"' in the sandbox still prints the key. No follow-up card yet.

<!-- comment 2026-12-25T23:44:26.308Z -->

Pull request #802 merged: sandbox: hide cloud, cluster and GPG keys kept where a variable says https://github.com/naeemba/dashboard/pull/802
