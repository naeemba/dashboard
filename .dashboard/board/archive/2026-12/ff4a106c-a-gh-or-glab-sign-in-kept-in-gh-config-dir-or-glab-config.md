---
id: ff4a106c-6f03-486b-82f3-77a23fe82f1e
title: A gh or glab sign-in kept in GH_CONFIG_DIR or GLAB_CONFIG_DIR is not hidden from agents
column: Cancelled
order: 47
priority: medium
parent: null
createdAt: 2026-12-25T10:09:24.870Z
updatedAt: 2026-12-25T21:58:07.576Z
finishedAt: 2026-12-25T21:58:07.576Z
---

pushKeys in src/main/sandbox/sandbox-rules.ts hides gh and glab-cli below XDG_CONFIG_HOME or ~/.config only. A person with GLAB_CONFIG_DIR=~/.glab or GH_CONFIG_DIR=~/.gh-work keeps the token in a file there, and the variable stays in the agent's environment.

What happens: an agent runs cat "$GLAB_CONFIG_DIR/config.yml", reads the token, and can do with curl everything the door refuses.

Fix: add both folders to pushKeys when the variables are set.

Issue: https://github.com/naeemba/dashboard/issues/773
Review: https://github.com/naeemba/dashboard/pull/772#discussion_r5054290164
