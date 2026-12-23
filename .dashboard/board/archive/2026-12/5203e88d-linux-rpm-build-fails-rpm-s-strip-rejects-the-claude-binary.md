---
id: 5203e88d-1516-42c5-ab1d-4bf4204c0843
title: "Linux .rpm build fails: rpm's strip rejects the Claude binary bundled with Agent SDK 0.3.357"
column: Done
order: 740
priority: urgent
parent: null
branch: linux-rpm-build-fails-rpm-s-strip-rejects-t
pullRequest: 737
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-23T09:58:29.750Z
updatedAt: 2026-12-23T10:22:42.789Z
finishedAt: 2026-12-23T10:22:12.458Z
---

The v2.85.1 release (CI run 51302778443) failed in build (linux), so publish refused. `pnpm run make` → maker-rpm → rpmbuild's %install post step runs /usr/bin/strip on every ELF, and it dies on the new bundled Claude Code binary:

/usr/bin/strip: .../app.asar.unpacked/node_modules/@anthropic-ai/claude-agent-sdk-linux-x64/stvO6MTU: error: non-load segment 23 includes file header and/or program header
error: Bad exit status from /var/tmp/rpm-tmp.* (%install)

SDK 0.3.332's binary stripped fine; #736 bumped to 0.3.357. macOS and Windows builds passed. Maker config: forge.config.ts:101 `new MakerRpm({ options: { bin: 'Dashboard' } })`.

Do: make the rpm build stop stripping (at least that binary; stripping a prebuilt single-file Bun/Node binary can break it anyway — check whether the .deb maker strips it too, and whether the 0.3.332 rpm shipped a stripped claude that still ran). Prove it with a local `pnpm run make` for rpm if rpmbuild is available, else say so and rely on CI. This is a hotfix for a release in flight: after merge a patch release follows.

<!-- comment 2026-12-23T10:11:41.994Z -->

Pull request #737 opened: Stop the rpm build from stripping the bundled Claude binary https://github.com/naeemba/dashboard/pull/737

<!-- comment 2026-12-23T10:21:34.537Z -->

Review loop converged in 1 round (floor-addressed): one nit fixed in d0d2548df, the incident version numbers dropped from the forge.config.ts strip comment and the docs/workflow README entry. Nothing open; CI green on the head commit. Ready to merge; a patch release follows the merge.

<!-- comment 2026-12-23T10:22:12.357Z -->

Pull request #737 merged: Stop the rpm build from stripping the bundled Claude binary https://github.com/naeemba/dashboard/pull/737

<!-- comment 2026-12-23T10:22:42.632Z -->

Pull request #737 merged: Stop the rpm build from stripping the bundled Claude binary https://github.com/naeemba/dashboard/pull/737
