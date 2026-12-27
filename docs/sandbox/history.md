# Sandbox: history

- 2026-12-25 — Any program starts in a sandbox from a role, a recipe and a switch for every limit.
  Servers on this machine work both ways (sandbox-decision-2). Not wired to the app yet: the runner
  of v3 stage 2 needs it first
- 2026-12-25 — A start is refused when a project's `.git` leads to a git folder that is not its own,
  or a link stands in any agent's folder on the way; a read-only role; two processes may start
  programs side by side. The runner needs all three before it can start agents
- 2026-12-25 — After each turn the app puts back a settings link an agent swapped, and tells of
  changed hooks, a planted repository and links in git's folder. These run or write outside the
  sandbox, so agents could not run in it by default before (sandbox-decision-4)
- 2026-12-25 — Agents push, fetch and use `gh` from the sandbox with the keys hidden, and the person
  is asked before an update changes `.claude` or `.mcp.json`. Before, a worker could commit and not
  deliver (sandbox-decision-5, sandbox-decision-6)
- 2026-12-25 — Agents use `glab` from the sandbox by the same door as `gh`: some of the person's
  projects are on GitLab, and there every command failed with the sign-in hidden
  (sandbox-decision-7). A GitHub Enterprise token kept in a variable no longer goes to any host an
  agent names
- 2026-12-25 — A change behind a settings link that a commit replaced is told wherever the link
  leads, and behind links in a folder that took its place. The recipe names what the agent reads
  there. Before, an agent could commit `.claude -> .` and write a hook later without a word
- 2026-12-25 — The app's line and the folder of its commands are shown in the sandbox: a session
  could ask the app nothing, and ran its commands from a build that a rebuild changes under it
- 2026-12-25 — `glab api` and `gh api` hide the tokens and secrets in an answer
  (sandbox-decision-9). Before, a maintainer's agent that read its project got the runner token with
  it, and `glab repo view -F json` showed it too
- 2026-12-25 — A change behind a link in a closed settings folder is told also when the link was
  there at the agent's start. Before, only a link that a commit replaced meanwhile was followed, so
  an agent in a project with `.claude/settings.json -> ../notes/x.json` could write a hook there
  without a word
- 2026-12-25 — A file an agent writes in the person's home folder and cannot do without is made for
  it: OpenCode ended in the sandbox on a machine it had never run on
- 2026-12-26 — Agents clone private repositories on a server the project has a remote on, and fetch
  and push the project's submodules (sandbox-decision-10). Before, both failed for the hidden
  sign-in, which stood in the way of agents in the sandbox by default
- 2026-12-26 — The account in OpenCode's database, a second way out like its sign-in file, is
  closed: the person's `opencode.db` is held read-only and the app's agents keep sessions in a
  database of their own, so neither can an agent plant an account nor does the person's start read
  one (agents-decision-15). Known gaps names only the sign-in file now
- 2026-12-26 — A sign-in kept where `GH_CONFIG_DIR` or `GLAB_CONFIG_DIR` says is hidden like one in
  the usual folder. Before, an agent read the token with `cat "$GLAB_CONFIG_DIR/config.yml"` and
  could do with `curl` everything the door refuses. The same goes for the sign-ins of `glab` and
  `gcloud` that stay in `~/.config` when `XDG_CONFIG_HOME` is elsewhere, and `glab`'s on a Mac
- 2026-12-26 — Cloud, cluster, Docker, GPG and `pass` keys kept where a variable in the app's
  environment says (`KUBECONFIG`, `AWS_SHARED_CREDENTIALS_FILE`, `GNUPGHOME` and six more) are
  hidden like those in the usual places. Before, with `KUBECONFIG=~/clusters/work.yaml` an agent
  read the cluster's key with `cat "$KUBECONFIG"`
- 2026-12-26 — A worker pushes only to the branch it was started on (sandbox-decision-11). Before,
  it could push to another card's branch, whose review then ran its code outside the sandbox with
  nobody asked, and to main where the forge has no branch rules
- 2026-12-26 — A chat that goes on from another may read the one folder with what was carried into
  it
- 2026-12-26 — Files of Git LFS go and come through the app (sandbox-decision-12). Before, a push
  with one failed for the hidden sign-in, and a private clone stopped at its first one
- 2026-12-26 — The Linux packages depend on git, bubblewrap, socat and ripgrep: on a machine without
  them every agent ran with the person's full rights
- 2026-12-26 — Settings of any agent that changed in a folder below the project's are told after the
  turn (sandbox-decision-13). Before, an agent could write `packages/api/opencode.json` without a
  word, and its command ran when the person next started OpenCode in `packages/api`
