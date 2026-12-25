---
id: 09efd1b0-8ab4-4a04-b9e3-5d4159e36f71
title: "Sandbox: hide a sign-in kept in GH_CONFIG_DIR or GLAB_CONFIG_DIR from agents"
column: Done
order: 788
priority: medium
parent: null
branch: sandbox-hide-a-sign-in-kept-in-gh-config-di
pullRequest: 794
assignee: Naeem Baghi
agent: terminal 10
createdAt: 2026-12-25T10:20:38.848Z
updatedAt: 2026-12-25T22:53:42.107Z
finishedAt: 2026-12-25T22:53:42.107Z
---

A sign-in kept in a folder of the person's choice is not hidden from agents.

`pushKeys` in `src/main/sandbox/sandbox-rules.ts` hides `gh` and `glab-cli` below `XDG_CONFIG_HOME` or `~/.config` only. A person with `GLAB_CONFIG_DIR=~/.glab` or `GH_CONFIG_DIR=~/.gh-work` keeps the token in a file there, and `agentVariables` leaves the variable in place.

What happens: an agent runs `cat "$GLAB_CONFIG_DIR/config.yml"`, reads the token, and can do with `curl` everything the door refuses.

Fix: add `environment.GH_CONFIG_DIR` and `environment.GLAB_CONFIG_DIR` to `pushKeys` when they are set.

Issue: https://github.com/naeemba/dashboard/issues/773
Review: https://github.com/naeemba/dashboard/pull/772#discussion_r5054290164

<!-- comment 2026-12-25T21:58:16.049Z -->

ff4a106c was the same card twice, and is cancelled.

<!-- comment 2026-12-25T22:11:47.224Z -->

Pull request #794 opened: sandbox: hide a sign-in kept in GH_CONFIG_DIR or GLAB_CONFIG_DIR https://github.com/naeemba/dashboard/pull/794

<!-- comment 2026-12-25T22:52:51.175Z -->

Converged, ready to merge: 3 review rounds, 3 findings fixed, 0 rejected, CI passed on 7a267c12e. Follow-up, not in #794: a gcloud sign-in in a folder CLOUDSDK_CONFIG names outside ~/.config and XDG_CONFIG_HOME is still readable by agents.

<!-- comment 2026-12-25T22:53:41.615Z -->

Pull request #794 merged: sandbox: hide a sign-in kept in GH_CONFIG_DIR or GLAB_CONFIG_DIR https://github.com/naeemba/dashboard/pull/794
