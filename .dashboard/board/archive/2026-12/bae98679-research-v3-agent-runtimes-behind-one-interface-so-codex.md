---
id: bae98679-6614-41f2-8843-6ff5c9d7cdcd
title: "Research (v3): agent runtimes behind one interface, so Codex, Gemini or a custom model can run main and workers"
column: Done
order: 846
priority: high
milestone: v3
parent: null
branch: research-v3-agent-runtimes-behind-one-inter
pullRequest: 628
createdAt: 2026-12-10T17:19:51.427Z
updatedAt: 2026-12-31T08:42:13.670Z
finishedAt: 2026-12-31T08:42:13.670Z
---

Research only: no code changes. Part of the next major version, with the feature-toggles card 4b19fc41 and the column-workflows research.

Idea: every place the app uses Claude Code goes through one interface (an "agent runtime"); each provider implements it; the runtime is chosen at launch or at run time. The interface sits at the agent-program level (Claude Code, Codex CLI, Gemini CLI, a harness that takes any model), not the raw model API: the app depends on an agent that edits files, runs commands and asks permission, and a raw API would mean rebuilding that.

Find the flaws before anyone builds it. Deliver a report in docs/research/:
1. Inventory: every place the app touches Claude Code (about 245 of 625 non-test files name it). Group them: spawning and flags (model, effort, permission mode, --screen/stream-json), hooks (guards, blocked/done marks, edit refusals), skills and slash commands the app types (/pr-loop, /work-card, /pr-conflicts, /compact), session logs and resume (restore, resume-ledger, reports), OSC 7501 status, cross-session messaging, MCP server registration, CLAUDE.md / worker-brief / system prompts, settings (denyInsteadOfPrompting, idleCompaction), usage and budget readings.
2. A verb list the app needs (start, send, resume, stop, status events, last report, install instructions, guard a tool call, register tools, usage...) mapped back to every entry of the inventory. Say which entries map to no verb.
3. Per runtime (Claude Code, Codex CLI, Gemini CLI, one any-model harness): which verbs it supports, from its current docs with a link per claim, and how (hooks, MCP, JSON output, resume ids). No claim without a source.
4. Capabilities, not "not implemented" errors: what the app hides or refuses when a runtime lacks a verb; how this meets the feature toggles of 4b19fc41.
5. The flaws: what cannot map cleanly (e.g. /pr-loop runs Claude subagents; the review loop; usage limits; permission prompts), what that costs a user on each runtime, and whether main must stay on Claude.
6. A staged plan with the size of each stage: extract the interface with Claude as its only implementation (nothing changes for the user), then a second runtime for workers only. A go/no-go recommendation.

<!-- comment 2026-12-11T22:31:29.138Z -->

Pull request #628 opened: Research: agent runtimes behind one interface (Codex, Gemini, OpenCode) https://github.com/naeemba/dashboard/pull/628

<!-- comment 2026-12-11T22:40:38.566Z -->

Review loop converged, ready to merge: 1 round, 4 findings fixed and 0 rejected (chat file count, Codex catches, effort example needs value-level capabilities, how partly sourced verbs are counted). CI passed on the head commit. Nothing left open.

<!-- comment 2026-12-15T10:03:15.484Z -->

PR #628 closed unmerged on request (2026-12-15): research parked, to be concluded later. Branch research-v3-agent-runtimes-behind-one-inter kept.

<!-- comment 2026-12-15T10:03:25.488Z -->

Pull request #628 closed without merging: Research: agent runtimes behind one interface (Codex, Gemini, OpenCode) https://github.com/naeemba/dashboard/pull/628; back to Doing

<!-- comment 2026-12-15T21:14:28.106Z -->

Prior art from T3 Code (MIT, github.com/pingdotgg/t3code): it runs Codex through `codex app-server` JSON-RPC (packages/effect-codex-app-server, apps/server/src/provider/CodexProvider.ts) and Claude through the Agent SDK, behind a ProviderAdapter that declares its capabilities. Its rule is never to emulate a missing permission mode or capability. Full comparison is on card 2150ad2b.

<!-- comment 2026-12-23T23:50:10.749Z -->

Taken further by card 529a58b7 (2026-12-24): any agent for main and workers, Claude on its direct connection and the others over ACP. The study's inventory still helps; its advice to keep main on Claude no longer holds.

<!-- comment 2026-12-31T08:42:07.084Z -->

Closed on 2026-12-31: the study is finished and was overtaken by the decision of 2026-12-24 that any agent can be main or a worker, over ACP, which has been built since. The report stays on the branch research-v3-agent-runtimes-behind-one-inter.
