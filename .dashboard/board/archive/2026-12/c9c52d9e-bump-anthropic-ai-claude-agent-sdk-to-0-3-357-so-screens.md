---
id: c9c52d9e-fa01-42f7-af2a-0b65cd311977
title: Bump @anthropic-ai/claude-agent-sdk to 0.3.357 so screens offer the newer models
column: Done
order: 739
priority: high
parent: null
branch: bump-anthropic-ai-claude-agent-sdk-to-0-3-3
pullRequest: 736
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-23T09:33:15.244Z
updatedAt: 2026-12-23T09:47:42.289Z
finishedAt: 2026-12-23T09:47:42.289Z
---

Claude screens list only the models the app's bundled Claude Code offers (session supportedModels, src/main/actions/pane/model.ts). package.json pins @anthropic-ai/claude-agent-sdk 0.3.332 (Claude Code 2.1.332); npm latest is 0.3.357, the terminal's claude is 2.1.355, so newer Opus/Sonnet models are missing from the screen's /model sheet and the foot's model picker.

Do: bump the SDK (and its platform packages via the lockfile) to 0.3.357, fix whatever its type or behaviour changes break, run pnpm check. Confirm with the new build (screenshot.mjs or a scratch session through the SDK) that supportedModels now lists the newer models, and say which ones in the PR. Hotfix: the user wants it released as a patch right after merge.

<!-- comment 2026-12-23T09:36:42.074Z -->

Pull request #736 opened: Bump @anthropic-ai/claude-agent-sdk to 0.3.357 https://github.com/naeemba/dashboard/pull/736

<!-- comment 2026-12-23T09:46:48.746Z -->

Review loop: 1 round, converged, ready to merge. Fixed one nit in 88f8ed734 (docs still named the 0.3.332 SDK pin). Nothing open, no conflicts, CI green on the head commit. Hotfix: patch release once merged.

<!-- comment 2026-12-23T09:47:42.182Z -->

Pull request #736 merged: Bump @anthropic-ai/claude-agent-sdk to 0.3.357 https://github.com/naeemba/dashboard/pull/736
