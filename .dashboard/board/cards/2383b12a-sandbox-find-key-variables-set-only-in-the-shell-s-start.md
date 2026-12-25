---
id: 2383b12a-af41-41d9-8ed4-4d86c757f854
title: "Sandbox: find key variables set only in the shell's start file"
column: Backlog
order: 88
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-25T23:43:54.981Z
updatedAt: 2026-12-25T23:43:54.981Z
---

Left open by #802, in the sandbox README's known gaps. The app reads KUBECONFIG, GH_CONFIG_DIR, GLAB_CONFIG_DIR and the others from the environment it was started with. With 'export KUBECONFIG=~/clusters/work.yaml' only in ~/.zshrc and the app started from a launcher, it never sees the variable, so an agent running zsh -ic 'cat "$KUBECONFIG"' still reads the key with readableKeys closed.

Done when: the variables of that list are read from the login shell too, as the app already does for PATH, and the files they name are hidden.
