---
id: 01ef2c8b-9107-454d-9562-882d706857b9
title: "Research: what Vercel's AI SDK (ai-sdk.dev) could do for the dashboard"
column: Done
order: 599
priority: medium
parent: null
createdAt: 2026-12-22T11:01:32.867Z
updatedAt: 2026-12-22T11:03:48.785Z
finishedAt: 2026-12-22T11:03:48.785Z
---

The user asked for a deeper look at the AI SDK (npm 'ai', https://ai-sdk.dev/) for anything useful to the Dashboard app. Research only, no code. Read its docs (core generateText/streamText, tools, agents, structured output, MCP client, UI hooks, AI Gateway, providers) and judge each against what the app does today: Claude Code sessions in panes, the Claude screen (src/renderer/chat), the manager, jobs, board, browser. For each candidate: what it would replace or add, a concrete example of what the person would see, the cost (dependency weight, an API key/billing path separate from Claude Code's subscription, Electron main vs renderer), and a verdict. Also say plainly where it does not fit. Cite the doc page per claim. Result as a comment on this card, then move the card to Done.

<!-- comment 2026-12-22T11:03:40.258Z -->

Verdict: no adoption now. The AI SDK (npm `ai`, v7.x, Node >=22, deps @ai-sdk/gateway + provider + provider-utils, zod peer — github.com/vercel/ai packages/ai/package.json) is a toolkit for apps that call model APIs themselves. The dashboard never does: every model call goes through Claude Code — CLI in panes, and @anthropic-ai/claude-agent-sdk query() in src/main/chat/claude-process.ts for the Claude screen — on the user's subscription. No direct API call, no ANTHROPIC_API_KEY anywhere in src.

Per candidate:

1. generateText/streamText (https://ai-sdk.dev/docs/ai-sdk-core/generating-text) — would add direct model calls for small jobs (e.g. a one-line summary of a pane's transcript, a card title from a note). What the person would see: a summary line under a worker pane. Cost: a separate billing path — Anthropic provider needs ANTHROPIC_API_KEY or authToken, or routes model strings through AI Gateway by default (https://ai-sdk.dev/providers/ai-sdk-providers/anthropic). That's a second bill beside the Max subscription, plus a key to store. Same job is doable today with a short agent-sdk query() on Haiku at no new cost. Verdict: no.

2. Tools + ToolLoopAgent (https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling, https://ai-sdk.dev/docs/agents/overview) — a tool loop with stopWhen, tool approval as request/response parts. Claude Code already is that loop, with Bash/Edit/MCP and permission prompts the Claude screen already renders (chat-permission.ts). Rebuilding it means reimplementing what the manager and workers get for free. Verdict: no.

3. Structured output (Output.object etc., https://ai-sdk.dev/docs/ai-sdk-core/generating-structured-data) — useful shape (e.g. "classify this pane: blocked / needs you / done" as a typed object for the manager). But it needs the direct-API path from 1. Agent SDK has its own outputFormat/JSON schema option; use that if the manager ever wants typed verdicts. Verdict: no; idea worth keeping for the "focused main pane" research card.

4. MCP client (@ai-sdk/mcp, https://ai-sdk.dev/docs/ai-sdk-core/mcp-tools) — the app is an MCP *server* (dashboard__ tools) consumed by Claude Code, not a client. Nothing to replace. Verdict: no fit.

5. UI hooks useChat (https://ai-sdk.dev/docs/ai-sdk-ui/overview, /chatbot, /transport) — packaged for React/Vue/Svelte/Angular; I found no documented framework-free hook. The renderer is plain TS + DOM (no React in package.json), and the Claude screen's transcript model is Claude Code's message stream, not UIMessage. DirectChatTransport ("Desktop or CLI apps where client and agent run together", /transport) is the one Electron-shaped piece, but it still wants a framework hook and an AI-SDK agent behind it. Verdict: no — would mean adding a framework and rewriting src/renderer/chat for no visible gain.

6. AI Gateway (https://vercel.com/docs/ai-gateway, /pricing) — needs a Vercel account and key; no markup on tokens, $5/month free credits on a model subset, then prepaid credits; BYOK paid tier only. It's for multi-provider routing/fallback. The dashboard is Claude-only on a subscription. Verdict: no.

7. Community Claude Code provider ai-sdk-provider-claude-code (https://ai-sdk.dev/providers/community-providers/claude-code) — the only piece that keeps the subscription (uses `claude login`, built on the Agent SDK). But it does NOT support AI SDK custom tools or tool streaming (capability table on that page), so it's the Agent SDK with an extra adapter layer and fewer features. We already call the Agent SDK directly. Verdict: no.

8. HarnessAgent (named on https://ai-sdk.dev/docs/introduction and /agents/overview: runs Claude Code, Codex, Pi behind one interface; not read in depth) — the only thing with a real future angle: if the dashboard ever wants worker panes running Codex as well as Claude Code, a common harness could be the seam. Today panes are Claude-only and run as real terminals; nobody has asked for Codex. Verdict: not now; revisit only if a second agent CLI is requested. Also @ai-sdk/tui (runAgentTUI) — irrelevant, panes are xterm on real CLIs.

9. Telemetry (OpenTelemetry via @ai-sdk/otel, https://ai-sdk.dev/docs/ai-sdk-core/telemetry) — only covers AI SDK calls; we have none. Note it records inputs/outputs by default once registered. Verdict: no fit.

Where it plainly does not fit: the app's value is orchestrating Claude Code sessions (panes, Claude screen, manager, jobs, board, browser), and AI SDK sits one layer below that — it would compete with Claude Code, not serve it. Every route except the community provider adds an API-key bill separate from the subscription. Electron main could host it (plain Node, no framework needed for Core; check Electron 45's bundled Node is >=22), renderer UI could not without adding React or similar.

If anything is taken from this: the "small typed side-call" idea (3) via Agent SDK's own structured output on Haiku, for manager verdicts — no new dependency.
