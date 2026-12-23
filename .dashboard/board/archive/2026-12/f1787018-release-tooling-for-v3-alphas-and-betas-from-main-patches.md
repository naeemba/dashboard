---
id: f1787018-0ab0-46bb-8cea-e168119261a3
title: "Release tooling for v3: alphas and betas from main, patches from 2.x, an update channel"
column: Done
order: 749
priority: high
milestone: v3/alpha
parent: null
branch: release-tooling-for-v3-alphas-and-betas-fro
pullRequest: 743
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-23T19:47:49.870Z
updatedAt: 2026-12-23T20:39:11.687Z
finishedAt: 2026-12-23T20:39:11.687Z
---

The owner decided on 2026-12-23 how v3 is versioned. `main` carries v3: all new work lands there, and alphas and betas are tags on it. `2.x` is a maintenance branch cut from `v2.86.0`; it takes only fixes copied over from `main` and is never merged back. There is no v3 branch.

## Build

- **Pre-releases from main:** `scripts/release.sh` cuts `v3.0.0-alpha.1`, then `alpha.2` and so on, then `v3.0.0-beta.1`, then `v3.0.0`. Each alpha or beta is a GitHub pre-release. The workflow already builds a pushed `v*-*` tag as a pre-release (workflow-decision-4); reuse that path where it fits.
- **Patches from 2.x:** the script and the Release workflow can cut `v2.86.1` from `2.x`, committing the bump and changelog to `2.x` and never to `main`. Today both assume `main`.
- **GitHub's latest release:** a 2.x patch stays the latest until 3.0.0 ships, and a 2.x patch cut after 3.0.0 must not take latest back from it.
- **Update channel:** a setting, stable by default. Stable never offers a pre-release. Pre-release offers the newest of either kind, so an alpha install is offered the next alpha, and later 3.0.0. Check that version comparison (`isNewer` in `src/main/update/release.ts`) orders alpha.2 < alpha.10 < beta.1 < 3.0.0.
- Check the Release retry workflow, the README check and CI still do the right thing for a pre-release and for a pull request into `2.x`.

## Not in this card

- The `appearance.v3` setting: card a8c7f3db adds it.
- Cutting a real release. Try the script without publishing one, and say in the PR what could not be tried.

Update the release docs in `docs/workflow/` with the branch and tag scheme, and how a fix is copied from `main` to `2.x`.

<!-- comment 2026-12-23T20:04:11.562Z -->

Pull request #743 opened: Cut v3 alphas and betas from main, patches from 2.x, and add an update channel https://github.com/naeemba/dashboard/pull/743

<!-- comment 2026-12-23T20:33:05.159Z -->

Review loop on #743 converged, ready to merge: 2 rounds, 9 findings addressed, 0 rejected, nothing left open. CI is green on the head commit 2e6e1c965. New in review: CI refuses a pull request into 2.x that merged main; the README check starts from the last release of either kind; a beta can be promoted unchanged without waiting for a CI run that never comes.

<!-- comment 2026-12-23T20:39:11.553Z -->

Pull request #743 merged: Cut v3 alphas and betas from main, patches from 2.x, and add an update channel https://github.com/naeemba/dashboard/pull/743
