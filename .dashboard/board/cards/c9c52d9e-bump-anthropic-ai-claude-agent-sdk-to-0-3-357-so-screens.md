---
id: c9c52d9e-fa01-42f7-af2a-0b65cd311977
title: Bump @anthropic-ai/claude-agent-sdk to 0.3.357 so screens offer the newer models
column: Todo
order: 4
priority: high
parent: null
createdAt: 2026-12-23T09:33:15.244Z
updatedAt: 2026-12-23T09:33:15.244Z
---

Claude screens list only the models the app's bundled Claude Code offers (session supportedModels, src/main/actions/pane/model.ts). package.json pins @anthropic-ai/claude-agent-sdk 0.3.332 (Claude Code 2.1.332); npm latest is 0.3.357, the terminal's claude is 2.1.355, so newer Opus/Sonnet models are missing from the screen's /model sheet and the foot's model picker.

Do: bump the SDK (and its platform packages via the lockfile) to 0.3.357, fix whatever its type or behaviour changes break, run pnpm check. Confirm with the new build (screenshot.mjs or a scratch session through the SDK) that supportedModels now lists the newer models, and say which ones in the PR. Hotfix: the user wants it released as a patch right after merge.
