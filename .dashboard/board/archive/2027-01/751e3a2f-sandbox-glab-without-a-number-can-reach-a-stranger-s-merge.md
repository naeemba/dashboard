---
id: 751e3a2f-085d-4c40-b3b8-b7abc2d3c901
title: "Sandbox: glab without a number can reach a stranger's merge request when origin is on another forge"
column: Cancelled
order: 62
priority: low
milestone: v3
parent: null
createdAt: 2026-12-25T10:59:19.305Z
updatedAt: 2027-01-01T17:06:39.425Z
finishedAt: 2027-01-01T17:06:39.425Z
---

Left open in the review of #772, forge-outside.ts:67. The push remote's path is taken to be on the base project's host, also when origin is on another forge. Example: origin is codeberg.org/me/project and upstream is on gitlab.com. If a stranger owns me on gitlab.com and has a merge request open from a branch of the same name, glab mr close with no number closes theirs, and mr merge would merge it where merging is allowed. Setting remote.pushDefault to the GitLab remote avoids it.

Refusing whenever the two hosts look unrelated would also refuse a company GitLab whose ssh host name differs from its web one. Look for a check that tells the two apart, such as asking GitLab whose merge request it is before a change. Before agents run in the sandbox by default.

<!-- comment 2026-12-25T20:07:12.014Z -->

Not needed now, decided 2026-12-25: it takes two different forges, a matching username and a matching branch name. Do not start it without being asked.

<!-- comment 2027-01-01T17:06:32.547Z -->

Cancelled on the person's word, 2027-01-01, after judging every open bug against main. True, but it needs two forges, the same username and the same branch name, and the obvious fix would refuse valid company GitLabs.
